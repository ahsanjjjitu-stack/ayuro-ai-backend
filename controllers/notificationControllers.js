const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const Booking = require("../models/bookingSchema");
const User = require("../models/userSchema");


// count admin unread notification 

const getUserUnreadNotificationCount = async (req, res) => {

    try {

        const userId = req.user?.userId;

        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid adminId not found in token",
            });
        }



        const userObjectId = new mongoose.Types.ObjectId(userId);


        const unreadCount = await Notification.countDocuments({
            recipient: userObjectId,
            recipientModel: { $in: ["User"] },
            isRead: false,
        });



        return res.status(200).json({
            success: true,
            unreadCount,
            data: {
                unreadCount,
            },
        });

    }
    catch (error) {
        console.error("Error in getAdminUnreadNotificationCount:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch unread notification count",
            error: error.message,
        });
    }

}











// get notification all data 

const getUserNotifications = async (req, res) => {

    try {

        const userId = req.user?.userId;

        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid adminId not found in token",
            });
        }


        const parsedLimit = parseInt(req.query.limit, 10);
        const limit = Number.isNaN(parsedLimit) || parsedLimit <= 0
            ? 15
            : Math.min(parsedLimit, 50);

        const cursor = req.query.cursor;
        const cursorId = req.query.cursorId;

        const userObjectId = new mongoose.Types.ObjectId(userId);



        const query = {
            recipient: userObjectId,
            recipientModel: { $in: ["User"] },
        };


        if (cursor && cursorId && mongoose.Types.ObjectId.isValid(cursorId)) {
            const cursorDate = new Date(cursor);
            if (!Number.isNaN(cursorDate.getTime())) {
                const cursorObjId = new mongoose.Types.ObjectId(cursorId);

                query.$or = [
                    { createdAt: { $lt: cursorDate } },
                    {
                        createdAt: cursorDate,
                        _id: { $lt: cursorObjId },
                    },
                ];
            }
        }



        const rawNotifications = await Notification.find(query)
            .sort({ createdAt: -1, _id: -1 })
            .limit(limit + 1)
            .lean();




        const hasMore = rawNotifications.length > limit;
        const notifications = hasMore
            ? rawNotifications.slice(0, limit)
            : rawNotifications;




        const bookingIdSet = new Set();
        notifications.forEach((n) => {
            if (n.relatedId && mongoose.Types.ObjectId.isValid(n.relatedId)) {
                bookingIdSet.add(n.relatedId);
            }
        });



        const bookingIds = Array.from(bookingIdSet).map(
            (id) => new mongoose.Types.ObjectId(id)
        );


        const bookingMap = new Map();
        if (bookingIds.length > 0) {
            const bookings = await Booking.find({
                _id: { $in: bookingIds },
                "patient.userId": userObjectId,
            }).lean();


            bookings.forEach((b) => {
                bookingMap.set(b._id.toString(), b)
            });
        }





        const formattedNotifications = notifications.map((n) => {
            let bookingData = null;

            if (n.relatedId) {
                const b = bookingMap.get(n.relatedId.toString());
                if (b) {
                    bookingData = {
                        _id: b._id ? b._id.toString() : "",
                        bookingId: b.bookingId || "",
                        adminId: b.adminId ? b.adminId.toString() : "",
                        patient: b.patient
                            ? {
                                userId: b.patient.userId ? b.patient.userId.toString() : "",
                                name: b.patient.name || "",
                                age: b.patient.age || "",
                                gender: b.patient.gender || "",
                                visitType: b.patient.visitType || "",
                                phone: b.patient.phone || "",
                                address: b.patient.address || "",
                                problem: b.patient.problem || "",
                            }
                            : null,
                        hospital: b.hospital
                            ? {
                                hospitalId: b.hospital.hospitalId ? b.hospital.hospitalId.toString() : "",
                                hospitalName: b.hospital.hospitalName || "",
                                address: b.hospital.address || "",
                                phone: b.hospital.phone || "",
                            }
                            : null,
                        doctor: b.doctor
                            ? {
                                doctorId: b.doctor.doctorId ? b.doctor.doctorId.toString() : "",
                                doctorName: b.doctor.doctorName || "",
                                specialty: b.doctor.specialty || "",
                                designation: b.doctor.designation || "",
                            }
                            : null,
                        appointment: b.appointment
                            ? {
                                dailySerialId: b.appointment.dailySerialId
                                    ? b.appointment.dailySerialId.toString()
                                    : "",
                                serialId: b.appointment.serialId
                                    ? b.appointment.serialId.toString()
                                    : "",
                                serialNumber: b.appointment.serialNumber || 0,
                                date: b.appointment.date || "",
                                dayOfWeek: b.appointment.dayOfWeek || "",
                                visitingHours: b.appointment.visitingHours || "",
                                bookingType: b.appointment.bookingType || "Chamber",
                            }
                            : null,
                        payment: b.payment
                            ? {
                                paymentOption: b.payment.paymentOption || "",
                                method: b.payment.method || "",
                                transactionId: b.payment.transactionId || "",
                                consultationFee: b.payment.consultationFee || 0,
                                hospitalServiceCharge: b.payment.hospitalServiceCharge || 0,
                                paidAmount: b.payment.paidAmount || 0,
                                dueAmount: b.payment.dueAmount || 0,
                                currency: b.payment.currency || "BDT",
                                status: b.payment.status || "partial",
                                paidAt: b.payment.paidAt ? new Date(b.payment.paidAt).toISOString() : "",
                            }
                            : null,
                        bookingStatus: b.bookingStatus || "",
                        createdAt: b.createdAt ? new Date(b.createdAt).toISOString() : "",
                        updatedAt: b.updatedAt ? new Date(b.updatedAt).toISOString() : "",
                    };
                }
            }

            return {
                _id: n._id.toString(),
                recipient: n.recipient ? n.recipient.toString() : "",
                recipientModel: n.recipientModel || "User",
                sender: n.sender ? n.sender.toString() : null,
                senderModel: n.senderModel || null,
                type: n.type || "GENERAL",
                title: n.title || "",
                message: n.message || "",
                relatedId: n.relatedId ? n.relatedId.toString() : null,
                isRead: Boolean(n.isRead),
                createdAt: n.createdAt ? new Date(n.createdAt).toISOString() : "",
                updatedAt: n.updatedAt ? new Date(n.updatedAt).toISOString() : "",
                booking: bookingData,
            };
        });




        // ৬. Cursor pagination তথ্য
        const lastItem = notifications.length > 0 ? notifications[notifications.length - 1] : null;
        const nextCursor = hasMore && lastItem && lastItem.createdAt
            ? new Date(lastItem.createdAt).toISOString()
            : null;
        const nextCursorId = hasMore && lastItem ? lastItem._id.toString() : null;

        return res.status(200).json({
            success: true,
            data: formattedNotifications,
            pagination: {
                hasMore,
                nextCursor,
                nextCursorId,
            },
        });

    }
    catch (error) {
        console.error("Error in getUserNotifications:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch user notifications",
            error: error.message,
        });
    }
}

















// notification unread to read 

const markUserNotificationAsRead = async (req, res) => {

    try {

        const userId = req.user?.userId;

        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid userId not found in token",
            });
        }



        const notificationId = req.params.id || req.params.notificationId || req.body.notificationId || req.body._id;

        if (!notificationId || !mongoose.Types.ObjectId.isValid(notificationId)) {
            return res.status(400).json({
                success: false,
                message: "Valid notification _id is required",
            });
        }



        const UserObjectId = new mongoose.Types.ObjectId(userId);
        const notificationObjectId = new mongoose.Types.ObjectId(notificationId);



        const notification = await Notification.findOne({
            _id: notificationObjectId,
            recipient: UserObjectId,
            recipientModel: { $in: ["User"] },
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
        console.error("Error in markUserNotificationAsRead:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to mark notification as read",
            error: error.message,
        });
    }

}

















// delete user single notification

const deleteUserNotification = async (req, res) => {

    try {

        const userId = req.user?.userId || req.user?.id || req.user?._id;

        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid userId not found in token",
            });
        }

        const notificationId =
            req.params.id ||
            req.params.notificationId ||
            req.body.notificationId ||
            req.body._id;

        if (!notificationId || !mongoose.Types.ObjectId.isValid(notificationId)) {
            return res.status(400).json({
                success: false,
                message: "Valid notification _id is required",
            });
        }



        const userObjectId = new mongoose.Types.ObjectId(userId);
        const notificationObjectId = new mongoose.Types.ObjectId(notificationId);


        const deletedNotification = await Notification.findOneAndDelete({
            _id: notificationObjectId,
            recipient: userObjectId,
            recipientModel: { $in: ["User"] },
        });



        if (!deletedNotification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found or access denied",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification deleted successfully",
            data: {
                _id: deletedNotification._id.toString(),
            },
        });

    }
    catch (error) {
        console.error("Error in deleteUserNotification:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete notification",
            error: error.message,
        });
    }

}











// get notification pushNotificationsEnabled


const getUserNotificationSettings = async (req, res) => {

    try {

        const userId = req.user?.userId || req.user?.id || req.user?._id;

        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid userId not found in token",
            });
        }



        const user = await User.findById(userId).select("_id pushNotificationsEnabled").lean();


        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }



        return res.status(200).json({
            success: true,
            message: "Notification settings fetched successfully",
            data: {
                _id: user._id.toString(),
                pushNotificationsEnabled:
                    typeof user.pushNotificationsEnabled === "boolean"
                        ? user.pushNotificationsEnabled
                        : true,
            },
        });

    }
    catch (error) {
        console.error("Error in getUserNotificationSettings:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch notification settings",
            error: error.message,
        });
    }

}










// update notification pushNotificationsEnabled


const updateUserNotificationSettings = async (req, res) => {

    try {

        const userId = req.user?.userId || req.user?.id || req.user?._id;

        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid userId not found in token",
            });
        }


        let enabledValue = req.body.pushNotificationsEnabled;


        if (typeof enabledValue === "string") {
            if (enabledValue.toLowerCase() === "true") enabledValue = true;
            else if (enabledValue.toLowerCase() === "false") enabledValue = false;
        }

        if (typeof enabledValue !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "pushNotificationsEnabled must be a boolean (true or false)",
            });
        }




        const updatedUser = await User.findOneAndUpdate(
            { _id: new mongoose.Types.ObjectId(userId) },
            { $set: { pushNotificationsEnabled: enabledValue } },
            { new: true, runValidators: true }
        )
            .select("_id pushNotificationsEnabled")
            .lean();



        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }




        return res.status(200).json({
            success: true,
            message: enabledValue
                ? "Push notifications enabled"
                : "Push notifications disabled",
            data: {
                _id: updatedUser._id.toString(),
                pushNotificationsEnabled: Boolean(updatedUser.pushNotificationsEnabled),
            },
        });


    }
    catch (error) {
        console.error("Error in updateUserNotificationSettings:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update notification settings",
            error: error.message,
        });
    }

}






module.exports = { getUserUnreadNotificationCount, getUserNotifications, markUserNotificationAsRead,
deleteUserNotification, getUserNotificationSettings, updateUserNotificationSettings };

