const express = require('express');
const router = express.Router();
const { verifySuperAdmin } = require('../superMiddlewers/superAuthMiddlewers');
const { getUsersForSuperAdmin } = require('../superAdminController/superAdminUserController');

router.get('/users', verifySuperAdmin, getUsersForSuperAdmin);

module.exports = router;