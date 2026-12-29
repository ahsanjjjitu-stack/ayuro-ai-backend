const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware");
const { getBookingPreviewData, createBooking, getUserAppointments, deleteBooking } = require("../controllers/bookingController");

router.get("/booking-serial", authMiddleware, getBookingPreviewData);
router.get("/user-appointments", authMiddleware, getUserAppointments);
router.post("/booking-serial-create", authMiddleware, createBooking);
router.delete("/user-appointments/:bookingId", authMiddleware, deleteBooking);

module.exports = router;