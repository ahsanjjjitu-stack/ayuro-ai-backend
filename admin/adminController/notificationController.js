const mongoose = require("mongoose");
const Notification = require("../../models/Notification");
const Booking = require("../../models/bookingSchema");
const ClinicAdmin = require("../../admin/adminModel/adminSchema");


const getAdminNotifications = async (req, res) => {

    try {

        const rawAdminId = req.user
            ? (req.user.adminId || req.user.id || req.user._id)
            : null;

        if (!rawAdminId || !mongoose.Types.ObjectId.isValid(rawAdminId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid adminId not found in token",
            });
        }


        const adminObjectId = new mongoose.Types.ObjectId(rawAdminId);


        const parsedLimit = parseInt(req.query.limit, 10);
        const limit = (!isNaN(parsedLimit) && parsedLimit > 0)
            ? Math.min(parsedLimit, 50)
            : 15;



        const query = {
            recipient: adminObjectId,
            recipientModel: { $in: ["HospitalAdmin"] },
        };


        const cursor = req.query.cursor;
        const cursorId = req.query.cursorId;


        if (cursor) {
            const cursorDate = new Date(cursor);
            if (isNaN(cursorDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid cursor date format",
                });
            }

            if (cursorId && mongoose.Types.ObjectId.isValid(cursorId)) {
                const cursorObjectId = new mongoose.Types.ObjectId(cursorId);
                query.$or = [
                    { createdAt: { $lt: cursorDate } },
                    { createdAt: cursorDate, _id: { $lt: cursorObjectId } },
                ];
            } else {
                query.createdAt = { $lt: cursorDate };
            }
        }



        const rowNotifications = await Notification.find(query)
            .sort({ createdAt: -1, _id: -1 })
            .limit(limit + 1)
            .lean();



        const hasMore = rowNotifications.length > limit;
        const paginatedNotifications = hasMore
            ? rowNotifications.slice(0, limit)
            : rowNotifications;





        const bookingIdSet = new Set();
        for (const notif of paginatedNotifications) {
            if (notif.relatedId && mongoose.Types.ObjectId.isValid(notif.relatedId)) {
                bookingIdSet.add(notif.relatedId.toString());
            }
        }



        const bookingIds = Array.from(bookingIdSet).map(
            (id) => new mongoose.Types.ObjectId(id)
        );




        const bookingMap = new Map();
        if (bookingIds.length > 0) {
            const bookings = await Booking.find({
                _id: { $in: bookingIds },
                adminId: adminObjectId,
            }).lean();

            for (const b of bookings) {
                bookingMap.set(b._id.toString(), b);
            }
        }




        const items = paginatedNotifications.map((notif) => {
            const relatedIdStr = notif.relatedId ? notif.relatedId.toString() : null;
            const matchedBooking = relatedIdStr ? (bookingMap.get(relatedIdStr) || null) : null;

            const formattedBooking = matchedBooking ? {
                _id: matchedBooking._id.toString(),
                bookingId: matchedBooking.bookingId || "",
                adminId: matchedBooking.adminId ? matchedBooking.adminId.toString() : "",
                patient: matchedBooking.patient ? {
                    userId: matchedBooking.patient.userId ? matchedBooking.patient.userId.toString() : "",
                    name: matchedBooking.patient.name || "",
                    age: matchedBooking.patient.age || "",
                    gender: matchedBooking.patient.gender || "",
                    visitType: matchedBooking.patient.visitType || "",
                    phone: matchedBooking.patient.phone || "",
                    address: matchedBooking.patient.address || "",
                    problem: matchedBooking.patient.problem || "",
                } : null,
                hospital: matchedBooking.hospital ? {
                    hospitalId: matchedBooking.hospital.hospitalId ? matchedBooking.hospital.hospitalId.toString() : "",
                    hospitalName: matchedBooking.hospital.hospitalName || "",
                    address: matchedBooking.hospital.address || "",
                    phone: matchedBooking.hospital.phone || "",
                } : null,
                doctor: matchedBooking.doctor ? {
                    doctorId: matchedBooking.doctor.doctorId ? matchedBooking.doctor.doctorId.toString() : "",
                    doctorName: matchedBooking.doctor.doctorName || "",
                    specialty: matchedBooking.doctor.specialty || "",
                    designation: matchedBooking.doctor.designation || "",
                } : null,
                appointment: matchedBooking.appointment ? {
                    dailySerialId: matchedBooking.appointment.dailySerialId ? matchedBooking.appointment.dailySerialId.toString() : "",
                    serialId: matchedBooking.appointment.serialId ? matchedBooking.appointment.serialId.toString() : "",
                    serialNumber: matchedBooking.appointment.serialNumber || 0,
                    date: matchedBooking.appointment.date || "",
                    dayOfWeek: matchedBooking.appointment.dayOfWeek || "",
                    visitingHours: matchedBooking.appointment.visitingHours || "",
                    bookingType: matchedBooking.appointment.bookingType || "",
                } : null,
                payment: matchedBooking.payment ? {
                    paymentOption: matchedBooking.payment.paymentOption || "",
                    method: matchedBooking.payment.method || "",
                    transactionId: matchedBooking.payment.transactionId || "",
                    consultationFee: matchedBooking.payment.consultationFee || 0,
                    hospitalServiceCharge: matchedBooking.payment.hospitalServiceCharge || 0,
                    paidAmount: matchedBooking.payment.paidAmount || 0,
                    dueAmount: matchedBooking.payment.dueAmount || 0,
                    currency: matchedBooking.payment.currency || "BDT",
                    status: matchedBooking.payment.status || "",
                    paidAt: matchedBooking.payment.paidAt ? new Date(matchedBooking.payment.paidAt).toISOString() : "",
                } : null,
                bookingStatus: matchedBooking.bookingStatus || "",
                documents: matchedBooking.documents ? {
                    appointmentPdf: matchedBooking.documents.appointmentPdf || "",
                } : null,
                createdAt: matchedBooking.createdAt ? new Date(matchedBooking.createdAt).toISOString() : "",
            } : null;

            return {
                _id: notif._id.toString(),
                recipient: notif.recipient ? notif.recipient.toString() : "",
                recipientModel: notif.recipientModel,
                sender: notif.sender ? notif.sender.toString() : null,
                senderModel: notif.senderModel || null,
                type: notif.type,
                title: notif.title,
                message: notif.message,
                relatedId: relatedIdStr,
                isRead: Boolean(notif.isRead),
                createdAt: notif.createdAt ? new Date(notif.createdAt).toISOString() : "",
                booking: formattedBooking,
            };
        });






        const lastItem = paginatedNotifications.length > 0
            ? paginatedNotifications[paginatedNotifications.length - 1]
            : null;

        const nextCursor = (hasMore && lastItem && lastItem.createdAt)
            ? new Date(lastItem.createdAt).toISOString()
            : null;

        const nextCursorId = (hasMore && lastItem && lastItem._id)
            ? lastItem._id.toString()
            : null;

        return res.status(200).json({
            success: true,
            data: items,
            pagination: {
                hasMore,
                nextCursor,
                nextCursorId,
            },
        });


    }
    catch (error) {
        console.error("Error in getAdminNotifications:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch admin notifications",
            error: error.message,
        });
    }

}













// notification unread to read 

const markAdminNotificationAsRead = async (req, res) => {

    try {

        const rawAdminId = req.user
            ? (req.user.adminId || req.user.id || req.user._id)
            : null;

        if (!rawAdminId || !mongoose.Types.ObjectId.isValid(rawAdminId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid adminId not found in token",
            });
        }



        const notificationId = req.params.id || req.params.notificationId || req.body.notificationId || req.body._id;

        if (!notificationId || !mongoose.Types.ObjectId.isValid(notificationId)) {
            return res.status(400).json({
                success: false,
                message: "Valid notification _id is required",
            });
        }



        const adminObjectId = new mongoose.Types.ObjectId(rawAdminId);
        const notificationObjectId = new mongoose.Types.ObjectId(notificationId);



        const notification = await Notification.findOne({
            _id: notificationObjectId,
            recipient: adminObjectId,
            recipientModel: { $in: ["HospitalAdmin"] },
        });



        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found or access denied",
            });
        }



        if (notification.isRead) {
            return res.status(200).json({
                success: true,
                message: "Notification is already marked as read",
                data: {
                    _id: notification._id.toString(),
                    isRead: true,
                },
            });
        }




        notification.isRead = true;
        await notification.save();

        return res.status(200).json({
            success: true,
            message: "Notification marked as read successfully",
            data: {
                _id: notification._id.toString(),
                isRead: true,
            },
        });


    }
    catch (error) {
        console.error("Error in markAdminNotificationAsRead:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to mark notification as read",
            error: error.message,
        });
    }

}





















// delete notification item controller 

const deleteNotification = async (req, res) => {
    try {
        const adminId = req.user
            ? (req.user.adminId || req.user.id || req.user._id)
            : null;
        const { notificationId } = req.params;

        console.log("Admin ID:", adminId);


        if (!adminId) {
            return res.status(401).json({
                success: false,
                message: "অনুমোদিত অ্যাডমিন আইডি পাওয়া যায়নি।"
            });
        }

        if (!notificationId || !mongoose.Types.ObjectId.isValid(notificationId)) {
            return res.status(400).json({
                success: false,
                message: "সঠিক নোটিফিকেশন আইডি প্রদান করুন।"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(adminId)) {
            return res.status(400).json({
                success: false,
                message: "অ্যাডমিন আইডির ফরম্যাট সঠিক নয়।"
            });
        }



        const deletedNotification = await Notification.findOneAndDelete({
            _id: notificationId,
            recipient: adminId,
            recipientModel: 'HospitalAdmin'
        });


        if (!deletedNotification) {
            return res.status(404).json({
                success: false,
                message: "নোটিফিকেশন পাওয়া যায়নি অথবা ডিলিট করার অনুমতি নেই।"
            });
        }

        return res.status(200).json({
            success: true,
            message: "নোটিফিকেশন সফলভাবে ডিলিট হয়েছে।",
            data: {
                _id: deletedNotification._id
            }
        });

    }
    catch (error) {
        console.error("Delete Notification Error:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে: " + error.message
        });
    }
}




// get admin notifications settings

const getAdminNotificationSettings = async (req, res) => {

    try {

        const rawAdminId = req.user
            ? (req.user.adminId || req.user.id || req.user._id)
            : null;


        if (!rawAdminId || !mongoose.Types.ObjectId.isValid(rawAdminId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid adminId not found in token",
            });
        }


        const admin = await ClinicAdmin.findById(rawAdminId).select("pushNotificationsEnabled").lean();

        if (!admin) {
            return res.status(404).json({
                success: false,
                message: "Admin profile not found",
            });
        }

        return res.status(200).json({
            success: true,
            pushNotificationsEnabled: admin.pushNotificationsEnabled !== undefined ? admin.pushNotificationsEnabled : true,
        });

    }
    catch (error) {
        console.error("Error in getAdminNotificationSettings:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to get notification settings",
            error: error.message,
        });
    }


}











// notification switch on/off

const updateAdminNotificationSettings = async (req, res) => {
    try {

        const rawAdminId = req.user
            ? (req.user.adminId || req.user.id || req.user._id)
            : null;


        if (!rawAdminId || !mongoose.Types.ObjectId.isValid(rawAdminId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid adminId not found in token",
            });
        }

        const { pushNotificationsEnabled } = req.body;

        if (typeof pushNotificationsEnabled !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "pushNotificationsEnabled (boolean) is required in body",
            });
        }



        const updatedAdmin = await ClinicAdmin.findByIdAndUpdate(
            rawAdminId,
            { $set: { pushNotificationsEnabled } },
            { new: true, runValidators: true }
        ).select("pushNotificationsEnabled");


        if (!updatedAdmin) {
            return res.status(404).json({
                success: false,
                message: "Admin profile not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: `Push notifications ${updatedAdmin.pushNotificationsEnabled ? "enabled" : "disabled"} successfully`,
            pushNotificationsEnabled: updatedAdmin.pushNotificationsEnabled,
        });

    }
    catch (error) {
        console.error("Error in updateAdminNotificationSettings:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update notification settings",
            error: error.message,
        });
    }
}





module.exports = {
    getAdminNotifications, markAdminNotificationAsRead, deleteNotification, getAdminNotificationSettings, updateAdminNotificationSettings
};