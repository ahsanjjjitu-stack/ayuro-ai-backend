const express = require('express');
const router = express.Router();
const { verifySuperAdmin } = require('../superMiddlewers/superAuthMiddlewers');
const { createHospitalAdmin } = require('../superAdminController/superAdminSettingController');

router.post('/hospital-admins', verifySuperAdmin, createHospitalAdmin);

module.exports = router;