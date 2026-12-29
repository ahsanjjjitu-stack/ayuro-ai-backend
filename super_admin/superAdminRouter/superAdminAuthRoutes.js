const express = require('express');
const { createSuperAdmin } = require('../superAdminController/SuperAdminAuthController');
const router = express.Router();

router.post('/register', createSuperAdmin);

module.exports = router;