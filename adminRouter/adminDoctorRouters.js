const express = require("express");
const router = express.Router();
const { saveOrUpdateDoctor, getHospitalDoctors, deleteDoctor } = require("../adminController/adminController");
const adminAuthMiddleware = require("../middleware/adminAuthMiddleware");

router.get("/getHospital-doctor", adminAuthMiddleware, getHospitalDoctors);
router.post("/saveOrUpdate-doctor", adminAuthMiddleware, saveOrUpdateDoctor);
router.delete("/doctor/delete/:id", adminAuthMiddleware, deleteDoctor);

module.exports = router;