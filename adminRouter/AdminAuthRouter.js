const erxpress = require("express");
const { createAdmin, adminLogin } = require("../adminController/adminAuthControllers");
const router = erxpress.Router();

router.post("/signup", createAdmin);
router.post("/login", adminLogin);

module.exports = router;