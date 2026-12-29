const mongoose = require("mongoose");
const Hospital = require('../../models/hospitalSchema');
const Doctor = require('../../models/doctorSchema');
const DailySerial = require('../../models/dailySerialSchema');



const getHospitalDortorsName = async (req, res) => {
    try {
        const adminId = req.user ? req.user.adminId : null;

        if (!adminId) {
            return res.status(400).json({
                success: false,
                message: "অ্যাডমিন আইডি পাওয়া যায়নি।"
            });
        }

        const hospital = await Hospital.findOne({ adminId: adminId }).select('_id');

        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "এই অ্যাডমিনের অধীনে কোনো হসপিটাল পাওয়া যায়নি।"
            });
        }

        const doctors = await Doctor.find({
            hospitalId: hospital._id,
            isActive: true
        })
            .select('_id name chamberDays chamberDate')
            .sort({ name: 1 })
            .lean();

        const formattedDoctors = doctors.map((doc) => {
            const chamberDays = Array.isArray(doc.chamberDays) ? doc.chamberDays : [];
            const chamberDate = Array.isArray(doc.chamberDate) ? doc.chamberDate : [];

            return {
                _id: doc._id,
                name: doc.name,
                chamberDays,
                chamberDate,
                defaultChamberDay: chamberDays[0] || null,
                defaultChamberDate: chamberDate[0] || null
            };
        });

        return res.status(200).json({
            success: true,
            count: formattedDoctors.length,
            data: formattedDoctors
        });
    } catch (error) {
        console.error("Get Doctors List Error:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে: " + error.message
        });
    }
};












// create serial controller 

const getBdTodayString = () => {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
};





// create serial controller
const createDailySerials = async (req, res) => {
    try {
        const adminId = req.user ? req.user.adminId : null;

        if (!adminId) {
            return res.status(401).json({
                success: false,
                message: "অনুমোদিত অ্যাডমিন আইডি পাওয়া যায়নি।"
            });
        }

        const { doctorId, date, dayOfWeek, totalSerial } = req.body;

        if (!doctorId || !date || !dayOfWeek || !totalSerial) {
            return res.status(400).json({
                success: false,
                message: "সকল তথ্য সঠিকভাবে প্রদান করুন।"
            });
        }

        // বাংলাদেশ সময় অনুযায়ী পাস্ট ডেট চেক
        const bdToday = getBdTodayString();
        if (date < bdToday) {
            return res.status(400).json({
                success: false,
                message: "অতীতের তারিখের জন্য সিরিয়াল তৈরি করা যাবে না।"
            });
        }




        const maxLimit = 100;
        const capacity = parseInt(totalSerial, 10);
        if (isNaN(capacity) || capacity <= 0 || capacity > maxLimit) {
            return res.status(400).json({
                success: false,
                message: `সিরিয়াল সংখ্যা ১ থেকে ${maxLimit}-এর মধ্যে হতে হবে।`
            });
        }

        const hospital = await Hospital.findOne({ adminId: adminId }).lean();

        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "এই অ্যাডমিনের অধীনে কোনো হসপিটাল পাওয়া যায়নি।"
            });
        }

        const doctor = await Doctor.findOne({ _id: doctorId, hospitalId: hospital._id }).lean();
        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: "নির্দিষ্ট ডাক্তারটি এই হসপিটালের অধীনে পাওয়া যায়নি।"
            });
        }

        const serialsArray = [];
        for (let i = 1; i <= capacity; i++) {
            serialsArray.push({
                serialNo: i,
                patientName: "",
                patientPhone: "",
                status: "available",
                frozenAt: null,
                frozenByUserId: null,
                bookedAt: null
            });
        }

        const filter = {
            hospitalId: hospital._id,
            doctorId: doctor._id,
            date: date
        };

        const updateData = {
            adminId: adminId,
            hospitalName: hospital.name,
            doctorName: doctor.name,
            dayOfWeek: dayOfWeek,
            maxCapacity: capacity,
            serials: serialsArray
        };

        const dailySerial = await DailySerial.findOneAndUpdate(
            filter,
            { $set: updateData },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        return res.status(200).json({
            success: true,
            message: `সফলভাবে ${capacity}টি সিরিয়াল স্লট তৈরি করা হয়েছে!`,
            data: dailySerial
        });

    } catch (error) {
        console.error("Create Daily Serials Error:", error);

        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                message: "এই তারিখে এই ডাক্তারের সিরিয়াল লিস্ট ইতিমধ্যে তৈরি করা হয়েছে।"
            });
        }

        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে: " + error.message
        });
    }
};















// get serial list 

const escapeRegex = (str = "") => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");


const formatDhakaDate = (dateObj) => {
    const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    });
    return formatter.format(dateObj); // YYYY-MM-DD
};



const getNextNDaysKeys = (daysCount) => {
    const keys = [];
    const now = new Date();
    const baseMs = now.getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    for (let i = 0; i < daysCount; i++) {
        keys.push(formatDhakaDate(new Date(baseMs + i * dayMs)));
    }
    return keys;
};







const getHospitalDailySerials = async (req, res) => {
    try {
        // 1. Get authenticated admin ID
        const adminId = req.user?.adminId;

        if (!adminId || !mongoose.Types.ObjectId.isValid(adminId)) {
            return res.status(401).json({
                success: false,
                message: "অনুমোদিত Admin পাওয়া যায়নি।"
            });
        }

        // 2. Validate pagination limit
        const requestedLimit = Number(req.query.limit);
        const limit =
            Number.isInteger(requestedLimit) && requestedLimit > 0
                ? Math.min(requestedLimit, 100)
                : 10;

        // 3. Validate cursor
        const cursor = req.query.cursor;
        if (cursor && !mongoose.Types.ObjectId.isValid(cursor)) {
            return res.status(400).json({
                success: false,
                message: "Invalid cursor."
            });
        }

        // 4. Find hospital belonging to admin
        const hospital = await Hospital.findOne({ adminId })
            .select("_id")
            .lean();

        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "এই Admin-এর অধীনে কোনো Hospital পাওয়া যায়নি।"
            });
        }

        // 5. Build DailySerial query with cursor, filter tab, and search
        const andConditions = [{ hospitalId: hospital._id }];

        if (cursor) {
            andConditions.push({
                _id: { $lt: new mongoose.Types.ObjectId(cursor) }
            });
        }

        // Filter tab: all | today | seven_days (7days)
        const rawFilter = String(req.query.filter || "all").trim().toLowerCase();

        if (rawFilter === "today") {
            const todayKey = formatDhakaDate(new Date());
            andConditions.push({ date: todayKey });
        } else if (
            rawFilter === "seven_days" ||
            rawFilter === "7days" ||
            rawFilter === "7_days"
        ) {
            const nextSevenDays = getNextNDaysKeys(7);
            andConditions.push({ date: { $in: nextSevenDays } });
        }

        // Search by doctorName, date, or dayOfWeek
        const searchTerm = String(req.query.search || "").trim();
        if (searchTerm) {
            const safeRegex = new RegExp(escapeRegex(searchTerm), "i");
            andConditions.push({
                $or: [
                    { doctorName: safeRegex },
                    { date: safeRegex },
                    { dayOfWeek: safeRegex }
                ]
            });
        }

        const query =
            andConditions.length === 1
                ? andConditions[0]
                : { $and: andConditions };

        // 6. Fetch paginated DailySerial records
        const dailySerials = await DailySerial.find(query)
            .select(
                "_id doctorId doctorName hospitalId hospitalName date dayOfWeek maxCapacity currentSerialRunning isAvailable serials"
            )
            .sort({ _id: -1 })
            .limit(limit + 1)
            .lean();

        // 7. Check for more records
        const hasMore = dailySerials.length > limit;
        if (hasMore) {
            dailySerials.pop();
        }

        // 8. Format serial information (unchanged)
        const formattedSerials = dailySerials.map(item => {
            const hasSerials =
                Array.isArray(item.serials) && item.serials.length > 0;

            const totalCount = hasSerials
                ? item.serials.length
                : (item.maxCapacity || 0);

            let bookedCount = 0;
            let availableCount = 0;

            if (hasSerials) {
                for (const serial of item.serials) {
                    if (serial.status === "booked") {
                        bookedCount++;
                    } else if (
                        serial.status === "available" ||
                        serial.status === "temporarily_frozen"
                    ) {
                        availableCount++;
                    }
                }
            } else {
                availableCount = totalCount;
            }

            return {
                _id: item._id,
                doctorId: item.doctorId,
                doctorName: item.doctorName,
                hospitalId: item.hospitalId,
                hospitalName: item.hospitalName,
                date: item.date,
                dayOfWeek: item.dayOfWeek,
                maxCapacity: totalCount,
                currentSerialRunning: item.currentSerialRunning,
                isAvailable: item.isAvailable,
                stats: {
                    total: totalCount,
                    booked: bookedCount,
                    available: availableCount
                }
            };
        });

        // 9. Generate next cursor
        const nextCursor =
            hasMore && formattedSerials.length > 0
                ? formattedSerials[formattedSerials.length - 1]._id.toString()
                : null;

        // 10. Send response
        return res.status(200).json({
            success: true,
            count: formattedSerials.length,
            hasMore,
            nextCursor,
            data: formattedSerials
        });
    } catch (error) {
        console.error("Get Hospital Daily Serials Error:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে।"
        });
    }
};









// delete serial by serialId and adminId


const deleteDailySerial = async (req, res) => {


    try {


        const adminId = req.user ? req.user.adminId : null;
        const serialId = req.params.id;


        const hospital = await Hospital.findOne({ adminId: adminId });
        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "এই অ্যাডমিনের অধীনে কোনো হসপিটাল পাওয়া যায়নি।"
            });
        }



        const dailySerial = await DailySerial.findOne({
            _id: serialId,
            hospitalId: hospital._id
        });




        if (!dailySerial) {
            return res.status(404).json({
                success: false,
                message: "নির্দিষ্ট সিরিয়াল লিস্টটি পাওয়া যায়নি বা আপনার এই ডাটা মুছে ফেলার অনুমতি নেই।"
            });
        }




        await DailySerial.findByIdAndDelete(serialId);

        return res.status(200).json({
            success: true,
            message: "ডাক্তারের ডেইলি সিরিয়াল লিস্ট সফলভাবে মুছে ফেলা হয়েছে।"
        });


    }
    catch (error) {
        console.error("Delete Daily Serial Error:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে: " + error.message
        });
    }

}




















// get serial all details controller 

const getDailySerialDetails = async (req, res) => {

    try {

        const adminId = req.user ? req.user.adminId : null;
        const serialId = req.params.id;


        const hospital = await Hospital.findOne({ adminId: adminId });
        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "এই অ্যাডমিনের অধীনে কোনো হসপিটাল পাওয়া যায়নি।"
            });
        }


        const dailySerial = await DailySerial.findOne({
            _id: serialId,
            hospitalId: hospital._id
        });



        if (!dailySerial) {
            return res.status(404).json({
                success: false,
                message: "ডেইলি সিরিয়াল তথ্যটি পাওয়া যায়নি।"
            });
        }



        let bookedCount = 0;
        let freezeCount = 0;
        let freeCount = 0;
        const totalCount = dailySerial.serials ? dailySerial.serials.length : dailySerial.maxCapacity;




        if (dailySerial.serials && dailySerial.serials.length > 0) {

            dailySerial.serials.forEach(slot => {
                if (slot.status === 'booked') {
                    bookedCount++;
                } else if (slot.status === 'temporarily_frozen') {
                    freezeCount++;
                } else if (slot.status === 'available') {
                    freeCount++;
                }
            });

        }
        else {
            freeCount = totalCount;
        }



        return res.status(200).json({
            success: true,
            data: {
                ...dailySerial.toObject(),
                stats: {
                    total: totalCount,
                    booked: bookedCount,
                    freeze: freezeCount,
                    free: freeCount
                }
            }
        });

    }
    catch (error) {
        console.error("Get Daily Serial Details Error:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে: " + error.message
        });
    }

}












const toggleSerialBooking = async (req, res) => {

    try {
        const adminId = req.user ? req.user.adminId : null;
        const serialId = req.params.id;
        const { isAvailable } = req.body;


        const hospital = await Hospital.findOne({ adminId: adminId });
        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "এই অ্যাডমিনের অধীনে কোনো হসপিটাল পাওয়া যায়নি।"
            });
        }



        const dailySerial = await DailySerial.findOne({
            _id: serialId,
            hospitalId: hospital._id
        });



        if (!dailySerial) {
            return res.status(404).json({
                success: false,
                message: "নির্দিষ্ট সিরিয়াল তালিকাটি পাওয়া যায়নি।"
            });
        }



        dailySerial.isAvailable = isAvailable;
        await dailySerial.save();



        return res.status(200).json({
            success: true,
            message: isAvailable ? "সিরিয়াল বুকিং চালু করা হয়েছে।" : "সিরিয়াল বুকিং বন্ধ করা হয়েছে।",
            isAvailable: dailySerial.isAvailable
        });

    }
    catch (error) {
        console.error("Toggle Serial Booking Error:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে: " + error.message
        });
    }

}









module.exports = {
    getHospitalDortorsName, createDailySerials, getHospitalDailySerials, deleteDailySerial,
    getDailySerialDetails, toggleSerialBooking
};