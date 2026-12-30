const express = require("express");
const router = express.Router();
const adminAuthMiddleware = require("../middleware/adminAuthMiddleware");
const { getHospitalDortorsName, createDailySerials, getHospitalDailySerials,
deleteDailySerial, getDailySerialDetails, 
toggleSerialBooking} = require("../adminController/adminSerialController");

router.get("/getHospital-doctor-name", adminAuthMiddleware, getHospitalDortorsName);
router.get("/get-daily-serial-list", adminAuthMiddleware, getHospitalDailySerials);
router.get("/get-daily-serial-details/:id", adminAuthMiddleware, getDailySerialDetails);
router.post("/create-daily-serials", adminAuthMiddleware, createDailySerials);
router.delete('/serial/delete/:id', adminAuthMiddleware, deleteDailySerial);
router.patch('/serial/toggle-status/:id', adminAuthMiddleware, toggleSerialBooking);

module.exports = router;