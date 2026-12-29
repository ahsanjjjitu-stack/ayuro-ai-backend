const Hospital = require("../models/hospitalSchema");
const Doctor = require("../models/doctorSchema");
const DailySerial = require("../models/dailySerialSchema");

exports.saveHospitalData = async (req, res) => {
 try {
    const data = req.body;
    const result = await Hospital.insertMany(Array.isArray(data) ? data : [data]);
    res.status(201).json({ message: "Hospital(s) created successfully!", data: result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};





exports.saveDoctorData = async (req, res) => {
  try {
    const data = req.body;

    const result = await Doctor.insertMany(Array.isArray(data) ? data : [data]);
    res.status(201).json({ message: "Doctor(s) created successfully!", data: result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }


};







exports.saveDailySerialData = async (req, res) => {
  try {
    const data = req.body;
    const result = await DailySerial.insertMany(Array.isArray(data) ? data : [data]);
    res.status(201).json({ message: "Daily serial(s) created successfully!", data: result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};







