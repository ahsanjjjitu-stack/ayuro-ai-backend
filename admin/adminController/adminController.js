const Hospital = require('../../models/hospitalSchema');
const Doctor = require('../../models/doctorSchema');
const DailySerial = require('../../models/dailySerialSchema');


const saveHospitalData = async (req, res) => {

    try {

        const adminId = req.user ? req.user.adminId : null;

        if (!adminId) {
            return res.status(400).json({
                success: false,
                message: "অ্যাডমিন আইডি পাওয়া যায়নি!"
            });
        }


        const hospitalData = {
            adminId: adminId,
            name: req.body.name || "নাম নেই",
            type: req.body.type || 'হাসপাতাল',
            regNumber: req.body.regNumber,
            logoUrl: req.body.logoUrl,
            bannerUrl: req.body.bannerUrl,
            bkashNo: req.body.bkashNo,
            nagadNo: req.body.nagadNo,
            description: req.body.description,
            contact: req.body.contact,
            location: req.body.location,
            departments: req.body.departments,
            facilities: req.body.facilities,
            operatingHours: req.body.operatingHours,
            pricingInfo: req.body.pricingInfo,
            bedInformation: req.body.bedInformation,
            hasBloodBank: req.body.hasBloodBank,
            supportedInsurances: req.body.supportedInsurances,
            isActive: req.body.isActive !== undefined ? req.body.isActive : true
        };



        const updatedHospital = await Hospital.findOneAndUpdate(
            { adminId: adminId },
            hospitalData,
            { new: true, upsert: true, runValidators: true }
        );



        res.status(200).json({
            success: true,
            message: "হাসপাতালের তথ্য সফলভাবে সংরক্ষণ করা হয়েছে।",
            data: updatedHospital
        });

    }
    catch (error) {
        console.error("Hospital Save Error:", error);
        res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে: " + error.message
        });
    }

}













// get hospital data by adminId 

const getHospitalData = async (req, res) => {

    try {

        const adminId = req.user ? req.user.adminId : null;

        if (!adminId) {
            return res.status(401).json({
                success: false,
                message: "অ্যাডমিন আইডি পাওয়া যায়নি!"
            });
        }


        const hospital = await Hospital.findOne({ adminId: adminId }).lean();



        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "কোনো হাসপাতালের তথ্য পাওয়া যায়নি।"
            });
        }


        res.status(200).json({
            success: true,
            data: hospital
        });

    }

    catch (error) {
        console.error("Get Hospital Error:", error);
        res.status(500).json({
            success: false,
            message: "সার্ভার এরর: " + error.message
        });
    }

}























const saveOrUpdateDoctor = async (req, res) => {

    try {

        const adminId = req.user ? req.user.adminId : null;
        const { doctorId, name, bmdcRegNumber, photoUrl, designation, degrees, specialty, specialties, experienceYears, searchKeywords, chamberDays, chamberDate, visitingHours, visitFee, consultationFee, contact, bio, languagesSpoken } = req.body;

        if (!adminId) {
            return res.status(400).json({
                success: false,
                message: "অ্যাডমিন আইডি পাওয়া যায়নি!"
            });
        }



        const hospital = await Hospital.findOne({ adminId: adminId });

        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "কোনো হাসপাতালের তথ্য পাওয়া যায়নি।"
            });
        }




        const hospitalId = hospital._id;
        const hospitalName = hospital.name;


        const city = hospital.location && hospital.location.city ? hospital.location.city : "";
        const area = hospital.location && hospital.location.area ? hospital.location.area : "";
        const locationStr = area && city ? `${area}, ${city}` : (city || area || "লোকেশন নেই");





        const doctorData = {
            adminId: adminId,
            hospitalId: hospitalId,
            hospitalName: hospitalName,
            location: locationStr,
            name: name || "নাম নেই",
            bmdcRegNumber: bmdcRegNumber || '',
            photoUrl: photoUrl || '',
            designation: designation || '',
            degrees: Array.isArray(degrees) ? degrees : [],
            specialty: specialty || 'সাধারণ চিকিৎসক',
            specialties: Array.isArray(specialties) ? specialties : [],
            experienceYears: experienceYears ? Number(experienceYears) : 0,
            searchKeywords: Array.isArray(searchKeywords) ? searchKeywords : [],
            chamberDays: Array.isArray(chamberDays) ? chamberDays : [],
            chamberDate: Array.isArray(chamberDate) ? chamberDate : [],
            visitingHours: visitingHours || '',
            visitFee: visitFee ? Number(visitFee) : 0,
            consultationFee: {
                firstVisit: consultationFee && consultationFee.firstVisit ? Number(consultationFee.firstVisit) : 0,
                followUpVisit: consultationFee && consultationFee.followUpVisit ? Number(consultationFee.followUpVisit) : 0
            },
            contact: {
                assistantNumber: contact && contact.assistantNumber ? contact.assistantNumber : ''
            },
            bio: bio || '',
            languagesSpoken: Array.isArray(languagesSpoken) ? languagesSpoken : []
        };

        let savedDoctor;




        if (doctorId && doctorId.trim() !== '') {

            savedDoctor = await Doctor.findOneAndUpdate(
                { _id: doctorId, adminId: adminId },
                { $set: doctorData },
                { new: true, runValidators: true }
            );



            if (!savedDoctor) {
                return res.status(404).json({
                    success: false,
                    message: "সম্পাদনা করার জন্য নির্দিষ্ট ডাক্তারটি পাওয়া যায়নি।"
                });
            }

            return res.status(200).json({
                success: true,
                message: "ডাক্তারের তথ্য সফলভাবে আপডেট করা হয়েছে!",
                data: savedDoctor
            });


        }
        else {

            savedDoctor = await Doctor.create(doctorData);

            return res.status(201).json({
                success: true,
                message: "নতুন ডাক্তার সফলভাবে যুক্ত করা হয়েছে!",
                data: savedDoctor
            });

        }


    }

    catch (error) {
        console.error("Save/Update Doctor Error:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে: " + error.message
        });
    }



}























// get doctor data by adminId and hospitalId


const getHospitalDoctors = async (req, res) => {

    try {

        const adminId = req.user ? req.user.adminId : null;
        const limit = Math.max(1, Math.min(parseInt(req.query.limit) || 10, 50));
        const lastId = req.query.lastId;

        if (!adminId) {
            return res.status(401).json({
                success: false,
                message: "অনুমতি পাওয়া যায়নি।"
            });
        }

        const hospital = await Hospital.findOne({ adminId: adminId });

        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "কোনো হাসপাতালের তথ্য পাওয়া যায়নি।"
            });
        }

        let query = {
            adminId: adminId,
            hospitalId: hospital._id
        };

        if (lastId) {

            if (!/^[0-9a-fA-F]{24}$/.test(lastId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid pagination cursor."
                });
            }

            query._id = { $lt: lastId };
        }

        const doctors = await Doctor.find(query)
            .sort({ _id: -1 })
            .limit(limit + 1)
            .lean();

        const hasMore = doctors.length > limit;

        if (hasMore) {
            doctors.pop();
        }

        const nextCursor = doctors.length > 0
            ? doctors[doctors.length - 1]._id.toString()
            : null;

        return res.status(200).json({
            success: true,
            count: doctors.length,
            hasMore: hasMore,
            nextCursor: nextCursor,
            data: doctors
        });

    } catch (error) {

        console.error("Get Hospital Doctors Error:", error);

        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে: " + error.message
        });
    }
};


















// delete doctor by doctorId and adminId
const deleteDoctor = async (req, res) => {
    try {
        const adminId = req.user ? req.user.adminId : null;
        const doctorId = req.params.id;

        const hospital = await Hospital.findOne({ adminId: adminId });

        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "কোনো হাসপাতালের তথ্য পাওয়া যায়নি।"
            });
        }

        const doctor = await Doctor.findOne({
            _id: doctorId,
            hospitalId: hospital._id,
            adminId: adminId
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: "নির্দিষ্ট ডাক্তারটি পাওয়া যায়নি অথবা আপনার এই ডাক্তার মুছে ফেলার অনুমতি নেই।"
            });
        }

          const deleteSerialsResult = await DailySerial.deleteMany({
            hospitalId: hospital._id,
            doctorId: doctorId
        });

        console.log(`Deleted ${deleteSerialsResult.deletedCount} daily serial schedules for doctor ID: ${doctorId}`);

        await Doctor.findByIdAndDelete(doctorId);

        return res.status(200).json({
            success: true,
            message: "ডাক্তার এবং তাঁর সাথে সম্পর্কিত সকল সিরিয়াল সফলভাবে মুছে ফেলা হয়েছে!"
        });

    }
    catch (error) {
        console.error("Delete Doctor & Serials Error:", error);
        return res.status(500).json({
            success: false,
            message: "সার্ভারে সমস্যা হয়েছে: " + error.message
        });
    }
};














module.exports = {
    saveHospitalData, getHospitalData, saveOrUpdateDoctor, getHospitalDoctors, deleteDoctor
}