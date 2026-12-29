const mongoose = require("mongoose");
const Booking = require("../../models/bookingSchema");
const sendNotification = require("../../utils/sendNotification");
const Notification = require("../../models/Notification");


function getDateRangesBDT() {
    const OFFSET_MS = 6 * 60 * 60 * 1000; // +06:00 (Asia/Dhaka)
    const nowUtc = new Date();
    const nowBDT = new Date(nowUtc.getTime() + OFFSET_MS);

    const year = nowBDT.getUTCFullYear();
    const month = nowBDT.getUTCMonth(); // 0-indexed
    const day = nowBDT.getUTCDate();

    const startOfToday = new Date(Date.UTC(year, month, day, 0, 0, 0, 0) - OFFSET_MS);
    const endOfToday = new Date(Date.UTC(year, month, day, 23, 59, 59, 999) - OFFSET_MS);
    const startOfMonth = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0) - OFFSET_MS);
    const startOfLast7Days = new Date(Date.UTC(year, month, day - 6, 0, 0, 0, 0) - OFFSET_MS);

    const pad = (n) => String(n).padStart(2, "0");
    const todayStr = `${year}-${pad(month + 1)}-${pad(day)}`;

    return {
        startOfToday,
        endOfToday,
        startOfMonth,
        todayStr,
        startOfLast7Days,
    };
}







// get dashboard stats

const getDashboardStats = async (req, res) => {
    try {
        const rawAdminId = req.user ? req.user.adminId : null;

        if (!rawAdminId || !mongoose.Types.ObjectId.isValid(rawAdminId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid adminId not found in token",
            });
        }

        const adminObjectId = new mongoose.Types.ObjectId(rawAdminId);
        const {
            startOfToday,
            endOfToday,
            startOfMonth,
            todayStr,
        } = getDateRangesBDT();

        const pipeline = [
            {
                $match: {
                    adminId: adminObjectId,
                    bookingStatus: { $ne: "cancelled" },
                },
            },
            {
                $facet: {
                    todayStats: [
                        {
                            $match: {
                                $or: [
                                    { createdAt: { $gte: startOfToday, $lte: endOfToday } },
                                    { "appointment.date": todayStr },
                                ],
                            },
                        },
                        {
                            $group: {
                                _id: null,
                                count: { $sum: 1 },
                                income: {
                                    $sum: {
                                        $cond: [
                                            { $in: ["$payment.status", ["paid", "partial"]] },
                                            { $ifNull: ["$payment.paidAmount", 0] },
                                            0,
                                        ],
                                    },
                                },
                            },
                        },
                    ],
                    monthStats: [
                        {
                            $match: {
                                createdAt: { $gte: startOfMonth, $lte: endOfToday },
                            },
                        },
                        {
                            $group: {
                                _id: null,
                                count: { $sum: 1 },
                                income: {
                                    $sum: {
                                        $cond: [
                                            { $in: ["$payment.status", ["paid", "partial"]] },
                                            { $ifNull: ["$payment.paidAmount", 0] },
                                            0,
                                        ],
                                    },
                                },
                            },
                        },
                    ],
                },
            },
        ];

        const [result] = await Booking.aggregate(pipeline);

        const todaySummary = result.todayStats[0] || { count: 0, income: 0 };
        const monthSummary = result.monthStats[0] || { count: 0, income: 0 };

        return res.status(200).json({
            success: true,
            message: "Dashboard stats loaded successfully",
            data: {
                todayOrders: todaySummary.count,
                todayIncome: todaySummary.income,
                monthOrders: monthSummary.count,
                monthIncome: monthSummary.income,
            },
        });
    } catch (error) {
        console.error("Dashboard Stats Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load dashboard stats",
            error: error.message,
        });
    }
};













// get admin order list 


const getAdminOrders = async (req, res) => {

    try {

        const adminId = req.user?.adminId;
        const { lastCreatedAt, lastId, filter = "today" } = req.query;
        const limit = parseInt(req.query.limit) || 20;

        if (!adminId || !mongoose.Types.ObjectId.isValid(adminId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid adminId not found in token",
            });
        }


        const adminObjectId = new mongoose.Types.ObjectId(adminId);
        const { startOfToday, endOfToday, startOfLast7Days, todayStr } = getDateRangesBDT();


        let query = {
            adminId: adminObjectId,
            bookingStatus: "confirmed",
        }



        if (filter === "week") {
            query.createdAt = { $gte: startOfLast7Days, $lte: endOfToday };
        } else {
            query.$or = [
                { createdAt: { $gte: startOfToday, $lte: endOfToday } },
                { "appointment.date": todayStr },
            ];
        }




        if (lastCreatedAt && lastId && mongoose.Types.ObjectId.isValid(lastId)) {
            const cursorCondition = [
                { createdAt: { $lt: new Date(lastCreatedAt) } },
                { _id: { $lt: new mongoose.Types.ObjectId(lastId) } },
            ];

            if (query.$or) {
                const existingOr = query.$or;
                delete query.$or;
                query.$and = [
                    { $or: existingOr },
                    { $or: cursorCondition },
                ];
            } else {
                query.$or = cursorCondition;
            }
        }

        const orders = await Booking.find(query)
            .sort({ createdAt: -1, _id: -1 })
            .limit(limit)
            .lean();

        let nextCursor = null;
        if (orders.length > 0) {
            const lastOrder = orders[orders.length - 1];
            nextCursor = {
                lastCreatedAt: lastOrder.createdAt,
                lastId: lastOrder._id,
            };
        }



        return res.status(200).json({
            success: true,
            count: orders.length,
            orders,
            nextCursor,
        });


    }
    catch (error) {
        console.error("Error in getAdminOrders:", error);
        return res.status(500).json({
            success: false,
            message: "অর্ডারগুলো লোড করতে সমস্যা হচ্ছে।",
        });
    }

}














// completed admin dashboard

const completeBookingOrder = async (req, res) => {

    try {

        const rawAdminId = req.user ? req.user.adminId : null;

        if (!rawAdminId || !mongoose.Types.ObjectId.isValid(rawAdminId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid adminId not found in token",
            });
        }



        const bookingId = req.params.id || req.params.bookingId || req.body.bookingId || req.body._id;

        if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).json({
                success: false,
                message: "Valid booking _id is required",
            });
        }



        const adminObjectId = new mongoose.Types.ObjectId(rawAdminId);
        const bookingObjectId = new mongoose.Types.ObjectId(bookingId);


        const booking = await Booking.findOne({
            _id: bookingObjectId,
            adminId: adminObjectId
        });




        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found or you do not have permission to update this booking",
            });
        }




        if (booking.bookingStatus === "cancelled") {
            return res.status(400).json({
                success: false,
                message: "Cancelled booking cannot be marked as completed",
            });
        }


        if (booking.bookingStatus === "completed") {
            return res.status(200).json({
                success: true,
                message: "Booking is already marked as completed",
                data: booking,
            });
        }




        booking.bookingStatus = "completed";
        await booking.save();



        const patientUserId = booking.patient.userId;
        console.log("patientUserId : ", patientUserId);

        if (patientUserId) {
            const doctorName = booking.doctor && booking.doctor.doctorName ? booking.doctor.doctorName : "ডাক্তার";
            const hospitalName = booking.hospital && booking.hospital.hospitalName ? booking.hospital.hospitalName : "হাসপাতাল";
            const serialNo = booking.appointment && booking.appointment.serialNumber ? booking.appointment.serialNumber : "";

            await sendNotification({
                recipientId: patientUserId,
                recipientModel: "User",
                senderId: adminObjectId,
                senderModel: "HospitalAdmin",
                type: "BOOKING_COMPLETED",
                title: "আপনার সিরিয়াল সম্পন্ন হয়েছে",
                message: `${hospitalName}-এ ${doctorName}-এর সাথে আপনার অ্যাপয়েন্টমেন্ট${serialNo ? ` (সিরিয়াল নং: ${serialNo})` : ""} সম্পন্ন হয়েছে।`,
                relatedId: booking._id,
            }, req);
        }




        return res.status(200).json({
            success: true,
            message: "Booking marked as completed successfully",
            data: booking,
        });


    }

    catch (error) {
        console.error("Error in completeBookingOrder:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to complete booking order",
            error: error.message,
        });
    }

}
















// order cancelled 

const cancelBookingOrder = async (req, res) => {


    try {

         const rawAdminId = req.user ? req.user.adminId : null;

        if (!rawAdminId || !mongoose.Types.ObjectId.isValid(rawAdminId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid adminId not found in token",
            });
        }



        const bookingId = req.params.id || req.params.bookingId || req.body.bookingId || req.body._id;

        if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).json({
                success: false,
                message: "Valid booking _id is required",
            });
        }



        const adminObjectId = new mongoose.Types.ObjectId(rawAdminId);
        const bookingObjectId = new mongoose.Types.ObjectId(bookingId);


        const booking = await Booking.findOne({
            _id: bookingObjectId,
            adminId: adminObjectId
        });




        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found or you do not have permission to update this booking",
            });
        }







        if (booking.bookingStatus === "completed") {
            return res.status(400).json({
                success: false,
                message: "Completed booking cannot be cancelled",
            });
        }

        if (booking.bookingStatus === "cancelled") {
            return res.status(200).json({
                success: true,
                message: "Booking is already marked as cancelled",
                data: booking,
            });
        }






        booking.bookingStatus = "cancelled";
        await booking.save();

        const patientUserId = booking.patient ? booking.patient.userId : null;
        console.log("patientUserId : ", patientUserId);

        if (patientUserId) {
            const doctorName = booking.doctor && booking.doctor.doctorName ? booking.doctor.doctorName : "ডাক্তার";
            const hospitalName = booking.hospital && booking.hospital.hospitalName ? booking.hospital.hospitalName : "হাসপাতাল";
            const serialNo = booking.appointment && booking.appointment.serialNumber ? booking.appointment.serialNumber : "";

            await sendNotification({
                recipientId: patientUserId,
                recipientModel: "User",
                senderId: adminObjectId,
                senderModel: "HospitalAdmin",
                type: "BOOKING_CANCELLED",
                title: "আপনার সিরিয়াল বাতিল করা হয়েছে",
                message: `${hospitalName}-এ ${doctorName}-এর সাথে আপনার অ্যাপয়েন্টমেন্ট${serialNo ? ` (সিরিয়াল নং: ${serialNo})` : ""} বাতিল করা হয়েছে।`,
                relatedId: booking._id,
            }, req);
        }

        return res.status(200).json({
            success: true,
            message: "Booking marked as cancelled successfully",
            data: booking,
        });



    }
    catch (error) {
        console.error("Error in cancelBookingOrder:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to cancel booking order",
            error: error.message,
        });
    }


}












// count admin unread notification 

const getAdminUnreadNotificationCount = async (req, res) => {

    try {

        const rawAdminId = req.user ? req.user.adminId : null;

        if (!rawAdminId || !mongoose.Types.ObjectId.isValid(rawAdminId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Valid adminId not found in token",
            });
        }



        const adminObjectId = new mongoose.Types.ObjectId(rawAdminId);


        const unreadCount = await Notification.countDocuments({
            recipient: adminObjectId,
            recipientModel: { $in: ["HospitalAdmin"] },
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










module.exports = {
    getDashboardStats, getAdminOrders, completeBookingOrder, cancelBookingOrder, getAdminUnreadNotificationCount
};


