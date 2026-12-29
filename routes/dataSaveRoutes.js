const express = require("express");
const router = express.Router();
const { saveHospitalData, saveDoctorData, saveDailySerialData } = require("../controllers/dataSaveController");

router.post("/save-hospital-data", saveHospitalData);
router.post("/save-doctor-data", saveDoctorData);
router.post("/save-daily-serial-data", saveDailySerialData);

module.exports = router;