const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema({
  bookingId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ClinicAdmin',
    required: true,
    index: true
  },
  patient: {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    name: { type: String, required: true, trim: true },
    age: { type: String, required: true, trim: true },
    gender: { type: String, required: true, trim: true },
    visitType: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, default: '', trim: true },
    problem: { type: String, default: '', trim: true }
  },
  hospital: {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital',
      required: true,
      index: true
    },
    hospitalName: { type: String, required: true, trim: true },
    address: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true }
  },
  doctor: {
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true
    },
    doctorName: { type: String, required: true, trim: true },
    specialty: { type: String, required: true, trim: true },
    designation: { type: String, default: '', trim: true }
  },
  appointment: {
    dailySerialId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DailySerial',
      required: true,
      index: true
    },
    serialId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    serialNumber: { type: Number, required: true },
    date: { type: String, required: true, index: true },
    dayOfWeek: { type: String, required: true, trim: true },
    visitingHours: { type: String, default: '', trim: true },
    bookingType: { type: String, default: 'Chamber' }
  },
  payment: {
    paymentOption: { type: String, required: true }, 
    method: { type: String, required: true }, 
    transactionId: { type: String, required: true, trim: true },
    consultationFee: { type: Number, required: true, default: 0 },
    hospitalServiceCharge: { type: Number, required: true, default: 0 },
    paidAmount: { type: Number, required: true, default: 0 },
    dueAmount: { type: Number, required: true, default: 0 },
    currency: { type: String, default: 'BDT' },
    status: { type: String, enum: ['paid', 'partial', 'pending'], default: 'partial' },
    paidAt: { type: Date, default: Date.now }
  },
  bookingStatus: {
    type: String,
    enum: ['confirmed', 'cancelled', 'completed'],
    default: 'confirmed',
    index: true
  },
  documents: {
    appointmentPdf: { type: String, default: '' }
  }
}, {
  timestamps: true
});

bookingSchema.index({ adminId: 1, bookingStatus: 1 });
bookingSchema.index({ "patient.userId": 1, createdAt: -1 });
bookingSchema.index({ "hospital.hospitalId": 1, "appointment.date": 1 });

const Booking = mongoose.model('Booking', bookingSchema);
module.exports = Booking;