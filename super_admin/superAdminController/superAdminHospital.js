const mongoose = require('mongoose');
const Hospital = require('../../models/hospitalSchema');
const Doctor = require('../../models/doctorSchema');
const DailySerial = require('../../models/dailySerialSchema');


const normalizeSubscriptionFilter = (filterValue) => {
    if (!filterValue || typeof filterValue !== 'string') return 'all';
    const cleaned = filterValue.trim().toLowerCase();
    const allowed = ['all', 'active', 'inactive', 'expired', 'cancelled'];
    return allowed.includes(cleaned) ? cleaned : 'all';
};


const escapeRegex = (text) => {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};


const encodeCursor = (createdAt, id) => {
    const payload = JSON.stringify({
        createdAt: new Date(createdAt).toISOString(),
        id: id.toString(),
    });
    return Buffer.from(payload, 'utf8').toString('base64');
};

const decodeCursor = (cursorString) => {
    try {
        if (!cursorString || typeof cursorString !== 'string') return null;
        const decoded = Buffer.from(cursorString, 'base64').toString('utf8');
        const parsed = JSON.parse(decoded);

        if (!parsed.createdAt || !parsed.id || !mongoose.Types.ObjectId.isValid(parsed.id)) {
            return null;
        }

        const parsedDate = new Date(parsed.createdAt);
        if (Number.isNaN(parsedDate.getTime())) {
            return null;
        }

        return {
            createdAt: parsedDate,
            id: new mongoose.Types.ObjectId(parsed.id),
        };
    } catch (err) {
        return null;
    }
};






const getHospitalsWithAdmin = async (req, res) => {

    try {

        const subscriptionFilter = normalizeSubscriptionFilter(req.query.status);
        const searchText = (req.query.search || '').trim();
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

        const decodedCursor = req.query.cursor ? decodeCursor(req.query.cursor) : null;
        if (req.query.cursor && !decodedCursor) {
            return res.status(400).json({
                success: false,
                message: 'Invalid cursor parameter',
            });
        }


        const pipeline = [];

        if (decodedCursor) {
            pipeline.push({
                $match: {
                    $or: [
                        { createdAt: { $lt: decodedCursor.createdAt } },
                        {
                            createdAt: decodedCursor.createdAt,
                            _id: { $lt: decodedCursor.id },
                        },
                    ],
                },
            });
        }


        // 2. Deterministic Sort (createdAt DESC, _id DESC)
        pipeline.push({
            $sort: { createdAt: -1, _id: -1 },
        });



        pipeline.push(
            {
                $lookup: {
                    from: 'clinicadmins',
                    localField: 'adminId',
                    foreignField: '_id',
                    as: 'adminDoc',
                    pipeline: [
                        {
                            $project: {
                                _id: 1,
                                name: 1,
                                email: 1,
                                status: 1,
                                accountStatus: 1,
                                subscriptionStatus: 1,
                                subscriptionPlan: 1,
                                subscriptionStartDate: 1,
                                subscriptionEndDate: 1,
                            },
                        },
                    ],
                },
            },
            {
                $unwind: {
                    path: '$adminDoc',
                    preserveNullAndEmptyArrays: true,
                },
            }
        );

        // 4. Subscription status filter (Admin-এর subscriptionStatus অনুযায়ী)
        if (subscriptionFilter !== 'all') {
            pipeline.push({
                $match: {
                    'adminDoc.subscriptionStatus': subscriptionFilter,
                },
            });
        }




        // 5. Search filter (Hospital name, location, contact numbers, Admin name, Admin email)
        if (searchText.length > 0) {
            const regex = new RegExp(escapeRegex(searchText), 'i');
            pipeline.push({
                $match: {
                    $or: [
                        { name: regex },
                        { 'location.address': regex },
                        { 'location.city': regex },
                        { 'location.area': regex },
                        { 'contact.hotline': regex },
                        { 'contact.reception': regex },
                        { 'contact.ambulanceNumber': regex },
                        { 'adminDoc.name': regex },
                        { 'adminDoc.email': regex },
                    ],
                },
            });
        }

        // 6. আরও ডাটা আছে কিনা (hasMore) বোঝার জন্য limit + 1 টা ডকুমেন্ট নেওয়া
        pipeline.push({ $limit: limit + 1 });






        // 7. আগের মতোই সব প্রয়োজনীয় ফিল্ড প্রজেক্ট করা
        pipeline.push({
            $project: {
                _id: 0,
                hospitalId: '$_id',
                name: '$name',
                location: '$location',
                contact: '$contact',
                createdAt: '$createdAt',
                admin: {
                    userId: '$adminDoc._id',
                    name: { $ifNull: ['$adminDoc.name', ''] },
                    email: { $ifNull: ['$adminDoc.email', ''] },
                    status: { $ifNull: ['$adminDoc.status', ''] },
                    accountStatus: { $ifNull: ['$adminDoc.accountStatus', ''] },
                    subscription: {
                        subscriptionStatus: { $ifNull: ['$adminDoc.subscriptionStatus', 'inactive'] },
                        subscriptionPlan: { $ifNull: ['$adminDoc.subscriptionPlan', null] },
                        subscriptionStartDate: { $ifNull: ['$adminDoc.subscriptionStartDate', null] },
                        subscriptionEndDate: { $ifNull: ['$adminDoc.subscriptionEndDate', null] },
                    },
                },
            },
        });





        const docs = await Hospital.aggregate(pipeline);

        const hasMore = docs.length > limit;
        const items = hasMore ? docs.slice(0, limit) : docs;

        const lastItem = items.length > 0 ? items[items.length - 1] : null;
        const nextCursor = hasMore && lastItem
            ? encodeCursor(lastItem.createdAt, lastItem.hospitalId)
            : null;

        return res.status(200).json({
            success: true,
            message: 'Hospitals fetched successfully',
            pagination: {
                nextCursor,
                hasMore,
                limit,
            },
            data: items,
        });

    }
    catch (error) {
        console.error('Get Hospitals With Admin Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load hospitals list',
        });
    }

}












// get hospital doctor for super admin

const getHospitalDoctorsForSuperAdmin = async (req, res) => {

    try {

        const { hospitalId } = req.params;

        if (!hospitalId || !mongoose.Types.ObjectId.isValid(hospitalId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid hospital ID format',
            });
        }


        const doctors = await Doctor.find({
            hospitalId: new mongoose.Types.ObjectId(hospitalId),
        })
            .sort({ createdAt: -1 })
            .lean();




        const formattedDoctors = doctors.map((doc) => {

            const firstVisitFee =
                doc.consultationFee && typeof doc.consultationFee.firstVisit === 'number'
                    ? doc.consultationFee.firstVisit
                    : doc.visitFee || 0;

            return {
                doctorId: doc._id,
                adminId: doc.adminId,
                hospitalId: doc.hospitalId,
                name: doc.name || '',
                visitingHours: doc.visitingHours || '',
                firstVisitFee,
                hospitalName: doc.hospitalName || '',
                specialty: doc.specialty || '',
            };

        });





        return res.status(200).json({
            success: true,
            message: 'Hospital doctors fetched successfully',
            totalDoctors: formattedDoctors.length,
            data: formattedDoctors,
        });

    }
    catch (error) {
        console.error('Get Doctors By HospitalId Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load hospital doctors',
        });
    }

}










// const get hospital doctor serial for super admin

const getDailySerialReport = async (req, res) => {
    try {

        const { hospitalId, doctorId } = req.params;
        const date = (req.query.date || '').trim();

        if (!hospitalId || !mongoose.Types.ObjectId.isValid(hospitalId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid hospital ID format',
            });
        }

        if (!doctorId || !mongoose.Types.ObjectId.isValid(doctorId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid doctor ID format',
            });
        }

        if (!date) {
            return res.status(400).json({
                success: false,
                message: 'Date query parameter is required',
            });
        }


        const dailySerial = await DailySerial.findOne({
            hospitalId: new mongoose.Types.ObjectId(hospitalId),
            doctorId: new mongoose.Types.ObjectId(doctorId),
            date,
        })
            .select('hospitalId doctorId date maxCapacity serials')
            .lean();



        if (!dailySerial) {
            const defaultCapacity = 0;
            return res.status(200).json({
                success: true,
                message: 'No serial record found for this date',
                data: {
                    hospitalId,
                    doctorId,
                    date,
                    maxCapacity: defaultCapacity,
                    booked: 0,
                    frozen: 0,
                    available: defaultCapacity,
                },
            });
        }



        const serialList = Array.isArray(dailySerial.serials) ? dailySerial.serials : [];
        const maxCapacity =
            typeof dailySerial.maxCapacity === 'number' && dailySerial.maxCapacity > 0
                ? dailySerial.maxCapacity
                : serialList.length || 0;

        let bookedCount = 0;
        let frozenCount = 0;
        let availableCount = 0;

        for (const s of serialList) {
            if (!s || !s.status) continue;
            if (s.status === 'booked') {
                bookedCount++;
            } else if (s.status === 'temporarily_frozen') {
                frozenCount++;
            } else if (s.status === 'available') {
                availableCount++;
            }
        }

        // যদি serials অ্যারে খালি থাকে বা কম থাকে, তাহলে available সংখ্যা safe ভাবে হিসাব করা
        if (serialList.length === 0) {
            availableCount = Math.max(maxCapacity - bookedCount - frozenCount, 0);
        }

        return res.status(200).json({
            success: true,
            message: 'Daily serial report fetched successfully',
            data: {
                hospitalId: dailySerial.hospitalId,
                doctorId: dailySerial.doctorId,
                date: dailySerial.date,
                maxCapacity,
                booked: bookedCount,
                frozen: frozenCount,
                available: availableCount,
            },
        });



    }
    catch (error) {
        console.error('Get Daily Serial Report Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load daily serial report',
        });
    }
}











module.exports = {
    getHospitalsWithAdmin,
    getHospitalDoctorsForSuperAdmin, getDailySerialReport
};