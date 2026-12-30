const Notification = require("../models/Notification");
const User = require("../models/userSchema");
const ClinicAdmin = require("../admin/adminModel/adminSchema");
const admin = require("../config/firebase");



const sendNotification = async (payload, req) => {

    try {

        const { recipientId, recipientModel, senderId, senderModel, type, title, message, relatedId = null } = payload;

        const newNotification = new Notification({
            recipient: recipientId,
            recipientModel,
            sender: senderId,
            senderModel,
            type,
            title,
            message,
            relatedId,
            isRead: false
        });

        await newNotification.save();


        const io = req.app.get("io");
        let isSocketDelivered = false;


        if (io) {

            const roomName = recipientId.toString();
            const room = io.sockets.adapter.rooms.get(roomName);


            if (room && room.size > 0) {
                io.to(roomName).emit("new_notification", {
                    _id: newNotification._id,
                    type,
                    title,
                    message,
                    relatedId,
                    createdAt: newNotification.createdAt,
                    isRead: false
                });
                isSocketDelivered = true;
                console.log(`Socket notification sent to room: ${roomName}`);
            }

        }


        if (!isSocketDelivered) {

            let recipientUser = null;

            if (recipientModel === 'User') {
                recipientUser = await User.findById(recipientId);
            } else if (recipientModel === 'HospitalAdmin' || recipientModel === 'Admin') {
                recipientUser = await ClinicAdmin.findById(recipientId);
            }



            if (recipientUser) {

                const isPushAllowed = recipientUser.pushNotificationsEnabled !== false;

                if (isPushAllowed && recipientUser.fcmTokens && recipientUser.fcmTokens.length > 0) {

                    const messagePayload = {
                        tokens: recipientUser.fcmTokens,
                        notification: {
                            title: title,
                            body: message
                        },
                        data: {
                            type: type,
                            relatedId: relatedId ? relatedId.toString() : "",
                            notificationId: newNotification._id.toString()
                        }
                    };

                    try {
                        const response = await admin.messaging().sendEachForMulticast(messagePayload);
                        console.log(`FCM Notification sent successfully: ${response.successCount} messages sent.`);
                    } catch (fcmError) {
                        console.error("Error sending FCM notification:", fcmError);
                    }
                } else {
                    console.log(`FCM skipped: Push notifications are disabled or no token found for ${recipientId}`);
                }

            }


        }

            return newNotification;

    } catch (error) {
        console.error("Error sending notification:", error);
        throw error;

    }

}



    module.exports = sendNotification;