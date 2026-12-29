const mongoose = require('mongoose');
const Hospital = require('../models/hospitalSchema');
const Doctor = require('../models/doctorSchema');
const DailySerial = require('../models/dailySerialSchema');
const Booking = require('../models/bookingSchema');
const sendNotification = require('../utils/sendNotification');





const getBookingPreviewData = async (req, res) => {

    try {

        const { hospitalId, doctorId, dailySerialId, serialNo } = req.query;

        if (!hospitalId || !doctorId || !dailySerialId || !serialNo) {
            return res.status(400).json({
                success: false,
                message: "প্রয়োজনীয় আইডিগুলো (hospitalId, doctorId, dailySerialId, serialNo) প্রদান করা হয়নি!"
            });
        }



        const [hospital, doctor, dailySerial] = await Promise.all([
            Hospital.findById(hospitalId).select("name type bkashNo nagadNo location.address location.city location.area departments pricingInfo"),
            Doctor.findById(doctorId).select("name designation degrees specialty specialties visitFee consultationFee"),
            DailySerial.findById(dailySerialId)
        ]);



        if (!hospital || !doctor || !dailySerial) {
            return res.status(404).json({
                success: false,
                message: "কাঙ্ক্ষিত হাসপাতাল, ডাক্তার অথবা সিরিয়ালের তথ্য পাওয়া যায়নি!"
            });
        }


        const targetSerial = dailySerial.serials.find(serial =>
            serial.serialNo === Number(serialNo)
        );



        if (!targetSerial) {
            return res.status(404).json({
                success: false,
                message: `${serialNo} নম্বর সিরিয়ালটি পাওয়া যায়নি!`
            });
        }




        const responsePayload = {
            hospital: {
                id: hospital._id,
                name: hospital.name,
                type: hospital.type,
                address: hospital.location?.address || "",
                city: hospital.location?.city || "",
                area: hospital.location?.area || "",
                departments: hospital.departments || [],
                bkashNo: hospital.bkashNo || "",
                nagadNo: hospital.nagadNo || "",
                serviceCharge: hospital.pricingInfo.serviceCharge || 0
            },
            doctor: {
                id: doctor._id,
                name: doctor.name,
                designation: doctor.designation,
                degrees: doctor.degrees || [],
                specialty: doctor.specialty,
                specialties: doctor.specialties || [],
                visitFee: doctor.visitFee,
                firstVisitFee: doctor.consultationFee.firstVisit,
                followUpVisitFee: doctor.consultationFee.followUpVisit
            },
            serial: {
                dailySerialId: dailySerial._id,
                serialId: targetSerial._id,
                serialNo: targetSerial.serialNo,
                date: dailySerial.date,
                status: targetSerial.status
            }
        };

        return res.status(200).json({
            success: true,
            message: "বুকিং প্রিভিউ ডেটা সফলভাবে লোড হয়েছে।",
            data: responsePayload
        });

    }
    catch (error) {
        console.error("Error in getBookingPreviewData:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে। দয়া করে আবার চেষ্টা করুন।"
        });
    }

}
















// ইউনিক বুকিং আইডি জেনারেটর (যেমন: AYU-20261112-000125)

const generateBookingId = async () => {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const count = await Booking.countDocuments();
    const sequence = String(count + 1).padStart(6, '0');
    return `AYU-${dateStr}-${sequence}`;
}







const createBooking = async (req, res) => {
    let session = null;

    try {
        const userId = req.user._id || req.user.id || req.user.userId;


        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "ইউজারের পরিচয় শনাক্ত করা যায়নি। দয়া করে আবার লগইন করুন।"
            });
        }


        const { hospitalId, doctorId, dailySerialId, serialId, patient, payment } = req.body;

        // ১. বেসিক ভ্যালিডেশন
        if (!hospitalId || !doctorId || !dailySerialId || !serialId || !patient || !payment) {
            return res.status(400).json({
                success: false,
                message: "প্রয়োজনীয় ডেটা মিসিং রয়েছে!"
            });
        }

        // ২. রিড-অনলি ডেটাগুলো (Hospital ও Doctor) সেশন ছাড়াই প্যারালালি এনে ফেলা (কোনো কনফ্লিক্ট হবে না)
        const [hospital, doctor] = await Promise.all([
            Hospital.findById(hospitalId),
            Doctor.findById(doctorId)
        ]);

        if (!hospital || !doctor) {
            return res.status(404).json({
                success: false,
                message: "হাসপাতাল অথবা ডাক্তারের তথ্য পাওয়া যায়নি!"
            });
        }

        // ৩. ইউনিক বুকিং আইডি আগেই জেনারেট করে রাখা (সেশনের বাইরে)
        const bookingId = await generateBookingId();

        // ৪. এবার রাইট অপারেশনের জন্য ট্রানজেকশন সেশন শুরু
        session = await mongoose.startSession();
        session.startTransaction();

        // সেশনের ভেতর সিঙ্গেল কুয়েরি দিয়ে DailySerial আনা
        const dailySerial = await DailySerial.findById(dailySerialId).session(session);

        if (!dailySerial) {
            await session.abortTransaction();
            session.endSession();
            return res.status(404).json({
                success: false,
                message: "সিরিয়ালের তথ্য পাওয়া যায়নি!"
            });
        }

        // ৫. নির্দিষ্ট সিরিয়াল স্লট খুঁজে বের করা
        const targetSerial = dailySerial.serials.id(serialId);

        if (!targetSerial) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({
                success: false,
                message: "নির্ধারিত সিরিয়াল স্লটটি পাওয়া যায়নি!"
            });
        }

        // ৬. ৮ মিনিট টাইম-আউট লজিক চেক
        const currentTime = new Date();
        let isExpired = false;

        if (targetSerial.status === 'temporarily_frozen' && targetSerial.frozenAt) {
            const frozenTime = new Date(targetSerial.frozenAt);
            const diffInMinutes = (currentTime - frozenTime) / (1000 * 60);
            if (diffInMinutes > 8) {
                isExpired = true;
            }
        }

        // ৭. স্ট্যাটাস ভ্যালিডেশন চেক
        if (targetSerial.status === 'booked' || (targetSerial.status === 'temporarily_frozen' && isExpired)) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({
                success: false,
                message: isExpired
                    ? "দুঃখিত! এই সিরিয়ালটি ধরে রাখার (Hold) সময়সীমা (৮ মিনিট) পার হয়ে গেছে। দয়া করে আবার চেষ্টা করুন।"
                    : "দুঃখিত! এই সিরিয়াল স্লটটি ইতিমধ্যে অন্য কেউ বুক করে ফেলেছে।"
            });
        }

        if (targetSerial.status === 'available') {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({
                success: false,
                message: "এই সিরিয়ালটি আগে টেম্পোরারি ফ্রিজ বা হোল্ড করা হয়নি!"
            });
        }





        // ৮. সিকিউরিটি চেক: যে ইউজার ফ্রিজ করেছে সে-ই বুক করছে কিনা (Null Safe)
        if (targetSerial.frozenByUserId) {
            if (targetSerial.frozenByUserId.toString() !== userId.toString()) {
                await session.abortTransaction();
                session.endSession();
                return res.status(403).json({
                    success: false,
                    message: "আপনার এই সিরিয়ালটি বুক করার অনুমতি নেই, কারণ এটি অন্য ইউজার দ্বারা হোল্ড করা হয়েছে।"
                });
            }
        }




        // ৯. স্লটটিকে 'booked' করে সেভ করা (সেশনের ভেতর সিকোয়েন্সিয়ালি)
        targetSerial.status = 'booked';
        targetSerial.patientName = patient.name;
        targetSerial.patientPhone = patient.phone;
        targetSerial.bookedAt = new Date();
        targetSerial.frozenByUserId = userId;

        await dailySerial.save({ session });

        // ১০. নতুন বুকিং ডকুমেন্ট তৈরি ও সেভ করা
        const newBooking = new Booking({
            bookingId,
            adminId: hospital.adminId,
            patient: {
                userId,
                name: patient.name,
                age: patient.age,
                gender: patient.gender,
                visitType: patient.visitType,
                phone: patient.phone,
                address: patient.address || '',
                problem: patient.problem || ''
            },
            hospital: {
                hospitalId: hospital._id,
                hospitalName: hospital.name,
                address: `${hospital.location.address}, ${hospital.location.area}, ${hospital.location.city}`,
                phone: hospital.contact.reception || hospital.contact.hotline || ''
            },
            doctor: {
                doctorId: doctor._id,
                doctorName: doctor.name,
                specialty: doctor.specialty,
                designation: doctor.designation || ''
            },
            appointment: {
                dailySerialId: dailySerial._id,
                serialId: targetSerial._id,
                serialNumber: targetSerial.serialNo,
                date: dailySerial.date,
                dayOfWeek: dailySerial.dayOfWeek,
                visitingHours: doctor.visitingHours || '',
                bookingType: 'Chamber'
            },
            payment: {
                paymentOption: payment.paymentOption,
                method: payment.method,
                transactionId: payment.transactionId,
                consultationFee: payment.consultationFee,
                hospitalServiceCharge: payment.hospitalServiceCharge,
                paidAmount: payment.paidAmount,
                dueAmount: payment.dueAmount,
                currency: 'BDT',
                status: payment.paymentOption === 'full_payment' ? 'paid' : 'partial',
                paidAt: new Date()
            },
            bookingStatus: 'confirmed'
        });

        await newBooking.save({ session });

        await session.commitTransaction();
        session.endSession();


        if (hospital.adminId) {
            await sendNotification({
                recipientId: hospital.adminId,
                recipientModel: 'HospitalAdmin', 
                senderId: userId,
                senderModel: 'User',
                type: 'NEW_BOOKING',
                title: 'নতুন সিরিয়াল বুকিং এসেছে!',
                message: `আপনার ${hospital.name}-এর ডাক্তার ${doctor.name}-এর কাছে নতুন সিরিয়াল বুক করেছেন ${patient.name} (সিরিয়াল নং: ${targetSerial.serialNo})।`,
                relatedId: newBooking._id
            }, req);
        }


        return res.status(201).json({
            success: true,
            message: "সিরিয়াল বুকিং সফলভাবে সম্পন্ন হয়েছে!",
            data: newBooking
        });

    } catch (error) {
        if (session) {
            await session.abortTransaction();
            session.endSession();
        }
        console.error("Error in createBooking:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে। দয়া করে আবার চেষ্টা করুন।"
        });
    }
};


















// get booking controller 

const getUserAppointments = async (req, res) => {

    try {

        const userId = req.user._id || req.user.id || req.user.userId;

        if (!userId) {
            return res.status(400).json({
                success: false,
                message: "ইউজার আইডি পাওয়া যায়নি।"
            });
        }


        const userObjectId = new mongoose.Types.ObjectId(userId);


        const countsAggregation = await Booking.aggregate([
            { $match: { "patient.userId": userObjectId } },
            {
                $group: {
                    _id: "$bookingStatus",
                    count: { $sum: 1 }
                }
            }
        ]);



        const counts = {
            confirmed: 0,
            cancelled: 0,
            completed: 0
        };




        countsAggregation.forEach(item => {
            if (item._id === 'confirmed') counts.confirmed = item.count;
            if (item._id === 'cancelled') counts.cancelled = item.count;
            if (item._id === 'completed') counts.completed = item.count;
        });



        const tabStatus = req.query.status || 'confirmed';
        const limit = parseInt(req.query.limit) || 15;
        const lastCreatedAt = req.query.lastCreatedAt;



        const query = {
            "patient.userId": userObjectId,
            bookingStatus: tabStatus.toLowerCase()
        };



        if (lastCreatedAt) {
            query.createdAt = { $lt: new Date(lastCreatedAt) };
        }




        const appointments = await Booking.find(query)
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean();




        const nextCursor = appointments.length > 0 ? appointments[appointments.length - 1].createdAt : null;
        const hasMore = appointments.length === limit;



        return res.status(200).json({
            success: true,
            counts: counts,
            data: appointments,
            pagination: {
                nextCursor: nextCursor,
                hasMore: hasMore,
                limit: limit
            }
        });


    }
    catch (error) {
        console.error("Error fetching user appointments:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে। দয়া করে আবার চেষ্টা করুন।"
        });
    }

}















// booking delete controller 


const deleteBooking = async (req, res) => {

    try {

        const userId = req.user._id || req.user.id || req.user.userId;
        const { bookingId } = req.params;


        if (!bookingId) {
            return res.status(400).json({
                success: false,
                message: "বুকিং আইডি পাওয়া যায়নি।"
            });
        }


        const booking = await Booking.findOne({
            _id: bookingId,
            "patient.userId": userId
        });
        

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "বুকিংটি পাওয়া যায়নি অথবা এটি মুছে ফেলার অনুমতি নেই।"
            });
        }



        if (booking.bookingStatus === 'confirmed') {
            return res.status(400).json({
                success: false,
                message: "কনফার্মড অ্যাপয়েন্টমেন্ট মোছা সম্ভব নয়। বাতিল বা সম্পন্ন হওয়ার পর মুছতে পারবেন।"
            });
        }


        await Booking.deleteOne({ _id: bookingId });
        return res.status(200).json({
            success: true,
            message: "বুকিংটি সফলভাবে মুছে ফেলা হয়েছে।",
            deletedBookingId: bookingId
        });


    }
    catch (error) {
        console.error("Error deleting booking:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে। আবার চেষ্টা করুন।"
        });
    }

}








module.exports = { getBookingPreviewData, createBooking, getUserAppointments, deleteBooking };