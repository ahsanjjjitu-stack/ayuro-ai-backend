const express = require('express');
const router = express.Router();
const { verifySuperAdmin } = require('../superMiddlewers/superAuthMiddlewers');
const { getHospitalsWithAdmin, getHospitalDoctorsForSuperAdmin, getDailySerialReport } = require('../superAdminController/superAdminHospital');

router.get('/hospitals', verifySuperAdmin, getHospitalsWithAdmin);
router.get('/hospitals/:hospitalId/doctors', verifySuperAdmin, getHospitalDoctorsForSuperAdmin);
router.get('/hospitals/:hospitalId/doctors/:doctorId/daily-serial', verifySuperAdmin, getDailySerialReport);

module.exports = router;