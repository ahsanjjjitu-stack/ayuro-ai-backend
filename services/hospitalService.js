const Hospital = require("../models/hospitalSchema");

const getHospitalInfoService = async ({ location, hospitalName, department, serviceType, hospitalType }) => {
    try {
        const mustClauses = [];
        const filterClauses = [];

      
        if (hospitalName) {
            mustClauses.push({
                text: {
                    query: hospitalName,
                    path: "name",
                    fuzzy: {
                        maxEdits: 2,
                        prefixLength: 1
                    }
                }
            });
        }

     
        if (location) {
            mustClauses.push({
                text: {
                    query: location,
                    path: ["location.area", "location.city", "location.address"],
                    fuzzy: {
                        maxEdits: 1
                    }
                }
            });
        }


        if (department) {
            mustClauses.push({
                text: {
                    query: department,
                    path: "departments"
                }
            });
        }

     
        if (serviceType) {
            mustClauses.push({
                text: {
                    query: serviceType,
                    path: "facilities"
                }
            });
        }

   
        if (hospitalType) {
            filterClauses.push({
                text: {
                    query: hospitalType,
                    path: "type"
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
                    hospitalId: "$_id",
                    name: 1,
                    type: 1,
                    regNumber: 1,
                    logoUrl: 1,
                    contact: 1,
                    location: 1,
                    departments: 1,
                    facilities: 1,
                    operatingHours: 1,
                    pricingInfo: 1,
                    bedInformation: 1,
                    hasBloodBank: 1,
                    rating: 1,
                    score: { $meta: "searchScore" }
                }
            },
            {
                $limit: 10
            }
        );

        const hospitals = await Hospital.aggregate(pipeline);

        if (!hospitals || hospitals.length === 0) {
            return { message: "আপনার তথ্যের সাথে মিলে যায় এমন কোনো হাসপাতাল বা ক্লিনিক পাওয়া যায়নি।" };
        }

        return { hospitals };

    } catch (error) {
        console.error('Error in getHospitalInfoService:', error);
        return { error: 'ডেটাবেজ থেকে হাসপাতালের তথ্য আনতে ব্যর্থ হয়েছে।' };
    }
};

module.exports = { getHospitalInfoService };