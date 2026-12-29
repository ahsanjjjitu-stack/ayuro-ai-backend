const express = require('express');
const { verifySuperAdmin } = require('../superMiddlewers/superAuthMiddlewers');
const { getDashboardStats } = require('../superAdminController/superDashboardController');
const router = express.Router();

router.get('/dashboard/stats', verifySuperAdmin, getDashboardStats);

module.exports = router;