const mongoose = require("mongoose");
const ChatSession = require("../models/chatSessionSchema");





// user chat session controller 

const getUserChatSessions = async (req, res) => {

    try {

        const userId = req.user?.userId;
        const { lastUpdatedAt, lastId } = req.query;
        const limit = parseInt(req.query.limit) || 20;


        let query = { userId };


        if (lastUpdatedAt && lastId) {
            query.$or = [
                { updatedAt: { $lt: new Date(lastUpdatedAt) } },
                { _id: { $lt: lastId } }
            ]
        }



        const sessions = await ChatSession.find(query)
            .select('_id title updatedAt')
            .sort({ updatedAt: -1, _id: -1 })
            .limit(limit)
            .lean();



        let nextCursor = null;
        if (sessions.length > 0) {
            const lastSession = sessions[sessions.length - 1];
            nextCursor = {
                lastUpdatedAt: lastSession.updatedAt,
                lastId: lastSession._id
            }
        }



        return res.status(200).json({
            success: true,
            count: sessions.length,
            sessions,
            nextCursor
        });


    }
    catch (error) {
        console.error("Error in getUserChatSessions:", error);
        return res.status(500).json({
            success: false,
            message: "চ্যাট সেশনগুলো লোড করতে সমস্যা হচ্ছে।"
        });
    }

}











// session delete

const deleteChatSession = async (req, res) => {
    try {

        const userId = req.user?.userId;
        const { sessionId } = req.params;



        const deletedSession = await ChatSession.findOneAndDelete({
            _id: sessionId,
            userId: userId
        });



        if (!deletedSession) {
            return res.status(404).json({
                success: false,
                message: "চ্যাট সেশনটি পাওয়া যায়নি বা এটি ডিলিট করার অনুমতি নেই।"
            });
        }

        return res.status(200).json({
            success: true,
            message: "চ্যাট সেশন সফলভাবে ডিলিট করা হয়েছে।",
            deletedSessionId: sessionId
        });


    }
    catch (error) {
        console.error("Error in deleteChatSession:", error);
        return res.status(500).json({
            success: false,
            message: "সেশন ডিলিট করতে সমস্যা হয়েছে।"
        });
    }
}




















// user chat message get controller 

const getSessionMessages = async (req, res) => {
    try {

        const userId = req.user?.userId;
        const { sessionId } = req.params;
        const { lastTimestamp, lastId } = req.query;
        const limit = parseInt(req.query.limit) || 26;


        const sessionExists = await ChatSession.findOne({
            _id: new mongoose.Types.ObjectId(sessionId),
            userId: new mongoose.Types.ObjectId(userId)
        }).select('_id').lean();



        if (!sessionExists) {
            return res.status(404).json({
                success: false,
                message: "চ্যাট সেশনটি পাওয়া যায়নি।"
            });
        }



        let matchStage = { _id: new mongoose.Types.ObjectId(sessionId) };




        let pipeLine = [
            { $match: matchStage },
            { $project: { messages: 1 } },
            { $unwind: "$messages" },
            { $sort: { "messages.timestamp": -1, "messages._id": -1 } }
        ];






        if (lastTimestamp && lastId) {
            pipeLine.push({
                $match: {
                    $or: [
                        { "messages.timestamp": { $lt: new Date(lastTimestamp) } },
                        {
                            "messages.timestamp": new Date(lastTimestamp),
                            "messages._id": { $lt: new mongoose.Types.ObjectId(lastId) }
                        }
                    ]
                }
            });
        }





        pipeLine.push(
            { $limit: limit },
            {
                $group: {
                    _id: "$_id",
                    messages: { $push: "$messages" }
                }
            }
        );




        const result = await ChatSession.aggregate(pipeLine);



        let messages = (result.length > 0 && result[0].messages) ? result[0].messages : [];



        let nextCursor = null;
        if (messages.length > 0) {
            const lastMessage = messages[messages.length - 1];
            nextCursor = {
                lastTimestamp: lastMessage.timestamp,
                lastId: lastMessage._id
            }
        }




        return res.status(200).json({
            success: true,
            count: messages.length,
            messages: messages,
            nextCursor: nextCursor
        });





    }
    catch (error) {
        console.error("Error in getSessionMessages:", error);
        return res.status(500).json({
            success: false,
            message: "মেসেজ লোড করতে সমস্যা হয়েছে।"
        });
    }


}









// search session controller

const searchChatSessions = async (req, res) => {
    try {

        const userId = req.user?.userId;
        const { query: searchQuery, lastUpdatedAt, lastId } = req.query;
        const limit = parseInt(req.query.limit) || 20;

        if (!userId) {
            return res.status(401).json({ success: false, message: "অনুমোদিত নয় (Unauthorized)" });
        }

        if (!searchQuery || searchQuery.trim() === "") {
            return res.status(400).json({ success: false, message: "অনুগ্রহ করে সার্চ কিওয়ার্ড দিন।" });
        }



        let dbQuery = {
            userId: new mongoose.Types.ObjectId(userId),
            title: { $regex: searchQuery, $options: "i" }
        };



        if (lastUpdatedAt && lastId) {

            dbQuery.$or = [
                { updatedAt: { $lt: new Date(lastUpdatedAt) } },
                {
                    updatedAt: new Date(lastUpdatedAt),
                    _id: { $lt: new mongoose.Types.ObjectId(lastId) }
                }
            ]

        }




        const sessions = await ChatSession.find(dbQuery)
            .select('_id title updatedAt')
            .sort({ updatedAt: -1, _id: -1 })
            .limit(limit)
            .lean();


        let nextCursor = null;

        if (sessions.length > 0) {

            const lastSession = sessions[sessions.length - 1];
            nextCursor = {
                lastUpdatedAt: lastSession.updatedAt,
                lastId: lastSession._id
            }

        }




        return res.status(200).json({
            success: true,
            count: sessions.length,
            sessions,
            nextCursor
        });
        

    }
    catch (error) {
        console.error("Error in searchChatSessions controller:", error);
        return res.status(500).json({
            success: false,
            message: "সেশন সার্চ করতে ব্যর্থ হয়েছে।"
        });
    }
}









module.exports = { getUserChatSessions, deleteChatSession, getSessionMessages, searchChatSessions };