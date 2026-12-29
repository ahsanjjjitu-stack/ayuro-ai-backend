const Doctor = require("../models/doctorSchema");
const redisClient = require("../config/redis");

const searchDoctorsService = async ({ location, specialty, specialties, hospitalName, doctorName, degrees, maxVisitFee, chamberDay }) => {
    try {
        const cacheKey = `doc_search:${doctorName || ""}:${specialty || ""}:${specialties || ""}:${location || ""}:${hospitalName || ""}:${degrees || ""}:${maxVisitFee || ""}:${chamberDay || ""}`.toLowerCase();

        try {
            const cachedData = await redisClient.get(cacheKey);
            if (cachedData) {
                console.log("⚡ Serving Doctor Search Results from Redis Cache!");
                return JSON.parse(cachedData);
            }
        }
        catch (redisError) {
            console.error("⚠️ Redis Get Error (Proceeding to DB):", redisError.message);
        }

        const mustClauses = [];
        const filterClauses = [];

        if (doctorName) {
            mustClauses.push({
                text: {
                    query: doctorName,
                    path: ["name", "searchKeywords"],
                    fuzzy: {
                        maxEdits: 2,
                        prefixLength: 1
                    }
                }
            });
        }

        if (specialty) {
            mustClauses.push({
                text: {
                    query: specialty,
                    path: ["specialty", "searchKeywords"],
                    fuzzy: {
                        maxEdits: 1
                    }
                }
            });
        }

        if (specialties) {
            mustClauses.push({
                text: {
                    query: specialties,
                    path: "specialties"
                }
            });
        }

        if (location) {
            mustClauses.push({
                text: {
                    query: location,
                    path: ["location", "searchKeywords"]
                }
            });
        }

        if (hospitalName) {
            mustClauses.push({
                text: {
                    query: hospitalName,
                    path: ["hospitalName", "searchKeywords"],
                    fuzzy: {
                        maxEdits: 2,
                        prefixLength: 1
                    }
                }
            });
        }

        if (degrees) {
            mustClauses.push({
                text: {
                    query: degrees,
                    path: "degrees"
                }
            });
        }

        if (chamberDay) {
            mustClauses.push({
                text: {
                    query: chamberDay,
                    path: "chamberDays"
                }
            });
        }

        if (maxVisitFee) {
            filterClauses.push({
                range: {
                    path: "visitFee",
                    lte: Number(maxVisitFee)
                }
            });
        }

        const pipeline = [];

        if (mustClauses.length > 0 || filterClauses.length > 0) {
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
        }

        pipeline.push(
            {
                $project: {
                    doctorId: "$_id",
                    name: 1,
                    designation: 1,
                    degrees: 1,
                    specialty: 1,
                    specialties: 1,
                    hospitalName: 1,
                    location: 1,
                    chamberDays: 1,
                    visitingHours: 1,
                    visitFee: 1,
                    consultationFee: 1,
                    contact: 1,
                    rating: 1,
                    score: { $meta: "searchScore" }
                }
            },
            {
                $limit: 10
            }
        );

        const doctors = await Doctor.aggregate(pipeline);

        try {
            if (doctors && doctors.length > 0) {
                await redisClient.setEx(cacheKey, 3600, JSON.stringify(doctors));
            }
        } catch (redisError) {
            console.error("⚠️ Redis Set Error:", redisError.message);
        }

        if (!doctors || doctors.length === 0) {
            return { message: "আপনার অনুসন্ধানের সাথে মিলে যায় এমন কোনো ডাক্তারের তথ্য পাওয়া যায়নি।" };
        }

        return { doctors };

    } catch (error) {
        console.error('Error in searchDoctorsService:', error);
        return { error: 'ডেটাবেজ থেকে ডাক্তারের তথ্য আনতে ব্যর্থ হয়েছে।' };
    }
}

module.exports = { searchDoctorsService };