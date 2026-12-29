const DailySerial = require("../models/dailySerialSchema");

const freezeSerialService = async ({ hospitalName, doctorName, date, serialNo, userId }) => {
    try {
        const now = new Date();
        const EIGHT_MINUTES_MS = 8 * 60 * 1000;
        const eightMinutesAgo = new Date(now.getTime() - EIGHT_MINUTES_MS);


        const updateSerialDoc = await DailySerial.findOneAndUpdate(
            {
                hospitalName: hospitalName,
                doctorName: doctorName,
                date: date,
                "serials.serialNo": Number(serialNo),
                $or: [
                    { "serials.status": "available" },
                    { "serials.status": "temporarily_frozen", "serials.frozenAt": { $lt: eightMinutesAgo } },
                    { "serials.frozenByUserId": userId }
                ]
            },
            {
                $set: {
                    "serials.$.status": "temporarily_frozen",
                    "serials.$.frozenAt": now,
                    "serials.$.frozenByUserId": userId
                }
            },
            { new: true }
        );










        if (updateSerialDoc) {
            const updatedSubDoc = updateSerialDoc.serials.find(s => s.serialNo === Number(serialNo));

            return {
                success: true,
                message: `সফলভাবে ${serialNo} নম্বর সিরিয়ালটি ৮ মিনিটের জন্য সাময়িকভাবে ফ্রিজ করা হয়েছে।`,
                payload: {
                    hospitalId: updateSerialDoc.hospitalId,
                    hospitalName: updateSerialDoc.hospitalName,
                    doctorId: updateSerialDoc.doctorId,
                    doctorName: updateSerialDoc.doctorName,
                    dailySerialId: updateSerialDoc._id,
                    serialId: updatedSubDoc ? updatedSubDoc._id : null,
                    serialNo: Number(serialNo),
                    date: updateSerialDoc.date,
                    expiresInMinutes: 8
                }
            };
        }












        const specificDoc = await DailySerial.findOne(
            { hospitalName, doctorName, date, "serials.serialNo": Number(serialNo) },
            { "serials.$": 1 }
        ).lean();

        if (!specificDoc || !specificDoc.serials || specificDoc.serials.length === 0) {
            return {
                success: false,
                message: `দুঃখিত, ${hospitalName}-এ ${doctorName}-এর ${date} তারিখের ${serialNo} নম্বর সিরিয়ালটি খুঁজে পাওয়া যায়নি।`
            };
        }









        const target = specificDoc.serials[0];

        if (target.status === 'booked') {
            return {
                success: false,
                isBooked: true,
                message: `${serialNo} নম্বর সিরিয়ালটি ইতিমধ্যে অন্য কারো দ্বারা বুক হয়ে গেছে।`
            };
        }








        if (target.status === 'temporarily_frozen' && target.frozenByUserId && target.frozenByUserId.toString() !== userId) {
            const frozenTime = new Date(target.frozenAt).getTime();
            if ((now.getTime() - frozenTime) <= EIGHT_MINUTES_MS) {
                return {
                    success: false,
                    isFrozenByOther: true,
                    message: `${serialNo} নম্বর সিরিয়ালটি বর্তমানে অন্য একজন ব্যবহারকারীর সাময়িকভাবে লক করা রয়েছে।`
                };
            }
        }









        const freshDocForSuggestion = await DailySerial.findOne({ hospitalName, doctorName, date }).select("serials").lean();
        const nextAvailable = freshDocForSuggestion ? freshDocForSuggestion.serials.find(s =>
            s.status === 'available' ||
            (s.status === 'temporarily_frozen' && s.frozenAt && new Date(s.frozenAt).getTime() < eightMinutesAgo.getTime())
        ) : null;

        return {
            success: false,
            raceConditionHappened: true,
            message: `দুঃখিত! ঠিক এই মুহূর্তে ${serialNo} নম্বর সিরিয়ালটি অন্য কেউ নিয়ে নিয়েছে।`,
            suggestedSerialId: nextAvailable ? nextAvailable._id : null,
            suggestedSerialNo: nextAvailable ? nextAvailable.serialNo : null
        };




    }
    catch (error) {
        console.error("Error in freezeSerialService:", error);
        return {
            success: false,
            message: "সিরিয়াল ফ্রিজ করতে টেকনিক্যাল সমস্যা হয়েছে। দয়া করে আবার চেষ্টা করুন।"
        };
    }
};

module.exports = freezeSerialService;