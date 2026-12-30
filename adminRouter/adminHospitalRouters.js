const express = require("express");
const router = express.Router();
const { saveHospitalData, getHospitalData } = require("../adminController/adminController");
const adminAuthMiddleware = require("../middleware/adminAuthMiddleware");

router.get("/get-hospital-data", adminAuthMiddleware , getHospitalData);
router.post("/save-hospital", adminAuthMiddleware, saveHospitalData);

module.exports = router;