const DailySerial = require("../models/dailySerialSchema");
const ClinicAdmin = require("../admin/adminModel/adminSchema");
const mongoose = require("mongoose");

const getBdTodayString = () => {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
};

const getSerialInfoService = async ({ doctorId, hospitalId, doctorName, hospitalName, date, dayOfWeek }) => {
    try {
        const bdToday = getBdTodayString();
        const now = new Date();

        // ১. ইউজার যদি পাস্ট ডেট দেয়, ডাটাবেজ হিট না করেই দ্রুত রিটার্ন
        if (date && date < bdToday) {
            return { message: "অতীতের তারিখের কোনো সিরিয়ালের তথ্য পাওয়া যাবে না।" };
        }

        // ২. অ্যাক্টিভ সাবস্ক্রিপশন থাকা অ্যাডমিনদের ID দ্রুত আনা
        const activeAdmins = await ClinicAdmin.find({
            accountStatus: "active",
            subscriptionStatus: "active",
          //  subscriptionEndDate: { $gte: now }
        })
            .select("_id")
            .lean();

        if (!activeAdmins || activeAdmins.length === 0) {
            return { message: "আপনার অনুসন্ধানের সাথে মিলে যায় এমন কোনো সিরিয়ালের তথ্য পাওয়া যায়নি।" };
        }

        const activeAdminIds = activeAdmins.map((admin) => admin._id);
        const activeAdminIdStrings = activeAdminIds.map((id) => id.toString());

        const mustClauses = [];
        const filterClauses = [];

        if (doctorId) {
            filterClauses.push({
                equals: {
                    path: "doctorId",
                    value: doctorId
                }
            });
        }

        if (hospitalId) {
            filterClauses.push({
                equals: {
                    path: "hospitalId",
                    value: hospitalId
                }
            });
        }

        if (doctorName) {
            mustClauses.push({
                text: {
                    query: doctorName,
                    path: "doctorName",
                    fuzzy: {
                        maxEdits: 2,
                        prefixLength: 1
                    }
                }
            });
        }

        if (hospitalName) {
            mustClauses.push({
                text: {
                    query: hospitalName,
                    path: "hospitalName",
                    fuzzy: {
                        maxEdits: 2,
                        prefixLength: 1
                    }
                }
            });
        }

        if (dayOfWeek) {
            mustClauses.push({
                text: {
                    query: dayOfWeek,
                    path: "dayOfWeek"
                }
            });
        }

        // পাস্ট ডেট ফিল্টার: নির্দিষ্ট তারিখ না দিলে আজ বা তার পরের তারিখ
        const minDate = date || bdToday;

        const pipeline = [];
        const useAtlasSearch = mustClauses.length > 0 || filterClauses.length > 0;

        if (useAtlasSearch) {
            const compoundObject = {};
            if (mustClauses.length > 0) {
                compoundObject.must = mustClauses;
            }
            if (filterClauses.length > 0) {
                compoundObject.filter = filterClauses;
            }

            pipeline.push({
                $search: {
                    index: "default",
                    compound: compoundObject
                }
            });

            // Atlas Search-এর পর অ্যাক্টিভ সাবস্ক্রিপশন ও পাস্ট ডেট ফিল্টার
            const postMatch = {
                date: date ? date : { $gte: minDate }
            };

            const adminIdMatchValues = activeAdminIds.concat(
                activeAdminIdStrings.map((s) => s)
            );
            postMatch.$expr = {
                $in: [{ $toString: "$adminId" }, activeAdminIdStrings]
            };

            pipeline.push({ $match: postMatch });
        } else {
            // সার্চ টেক্সট বা ফিল্টার না থাকলে সরাসরি দ্রুত $match
            const matchStage = {
                adminId: { $in: activeAdminIds },
                date: date ? date : { $gte: minDate }
            };

            if (doctorId && mongoose.Types.ObjectId.isValid(doctorId)) {
                matchStage.doctorId = new mongoose.Types.ObjectId(doctorId);
            }
            if (hospitalId && mongoose.Types.ObjectId.isValid(hospitalId)) {
                matchStage.hospitalId = new mongoose.Types.ObjectId(hospitalId);
            }

            pipeline.push({ $match: matchStage });
        }

        const eightMinutesAgo = new Date(Date.now() - 8 * 60 * 1000);

        pipeline.push(
            {
                $project: {
                    dailySerialId: "$_id",
                    hospitalId: 1,
                    hospitalName: 1,
                    doctorId: 1,
                    doctorName: 1,
                    date: 1,
                    dayOfWeek: 1,
                    maxCapacity: 1,
                    currentSerialRunning: 1,
                    isAvailable: 1,
                    filteredSerials: {
                        $filter: {
                            input: "$serials",
                            as: "item",
                            cond: {
                                $or: [
                                    { $eq: ["$$item.status", "available"] },
                                    {
                                        $and: [
                                            { $eq: ["$$item.status", "temporarily_frozen"] },
                                            { $lt: ["$$item.frozenAt", eightMinutesAgo] }
                                        ]
                                    }
                                ]
                            }
                        }
                    },
                    ...(useAtlasSearch ? { score: { $meta: "searchScore" } } : {})
                }
            },
            {
                $addFields: {
                    nextAvailableSerial: { $arrayElemAt: ["$filteredSerials", 0] },
                    totalAvailableCount: { $size: "$filteredSerials" }
                }
            },
            {
                $limit: 5
            }
        );

        const serialsData = await DailySerial.aggregate(pipeline);

        if (!serialsData || serialsData.length === 0) {
            return { message: "আপনার অনুসন্ধানের সাথে মিলে যায় এমন কোনো সিরিয়ালের তথ্য পাওয়া যায়নি।" };
        }

        const processedResults = serialsData.map((doc) => ({
            dailySerialId: doc.dailySerialId,
            hospitalName: doc.hospitalName,
            doctorName: doc.doctorName,
            date: doc.date,
            dayOfWeek: doc.dayOfWeek,
            currentSerialRunning: doc.currentSerialRunning,
            totalAvailableCount: doc.totalAvailableCount,
            nextAvailableSerial: doc.nextAvailableSerial
                ? {
                      serialId: doc.nextAvailableSerial._id,
                      serialNo: doc.nextAvailableSerial.serialNo
                  }
                : null
        }));

        return { serials: processedResults };
    } catch (error) {
        console.error("Error in getSerialInfoService:", error);
        return { error: "ডাটাবেজ থেকে সিরিয়ালের তথ্য আনতে ব্যর্থ হয়েছে।" };
    }
};

module.exports = { getSerialInfoService };