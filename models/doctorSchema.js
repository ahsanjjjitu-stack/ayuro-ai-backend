const mongoose = require("mongoose");

const doctorSchema = new mongoose.Schema({
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  hospitalId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Hospital', 
    required: true,
    index: true 
  },
  hospitalName: { 
    type: String, 
    required: true,
    trim: true,
    index: true 
  },
  location: { 
    type: String, 
    required: true,
    trim: true,
    index: true 
  }, 
  name: { 
    type: String, 
    required: true,
    trim: true,
    index: true 
  },
  bmdcRegNumber: {
    type: String,
    trim: true,
    default: ''
  },
  photoUrl: {
    type: String,
    default: ''
  },
  designation: {
    type: String,
    trim: true,
    default: ''
  },
  degrees: [{ 
    type: String,
    trim: true,
    index: true 
  }], 
  specialty: { 
    type: String, 
    required: true,
    trim: true,
    index: true 
  }, 
  specialties: [{ 
    type: String, 
    trim: true,
    index: true 
  }],
  experienceYears: {
    type: Number,
    default: 0
  },
  searchKeywords: [{ 
    type: String,
    trim: true,
    lowercase: true 
  }], 
  chamberDays: [{ 
    type: String,
    trim: true,
    index: true 
  }],

  chamberDate: [{ 
    type: String,
    trim: true,
    index: true 
  }],

  visitingHours: { 
    type: String,
    trim: true 
  }, 
  visitFee: { 
    type: Number, 
    required: true,
    default: 0,
    index: true 
  },
  consultationFee: {
    firstVisit: { type: Number, default: 0 },
    followUpVisit: { type: Number, default: 0 }
  },
  contact: {
    assistantNumber: { type: String, default: '' }
  },
  bio: {
    type: String,
    trim: true,
    default: ''
  },
  languagesSpoken: [{
    type: String,
    trim: true
  }],
  rating: {
    type: Number,
    default: 0.0,
    min: 0,
    max: 5
  },
  totalReviews: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
  }
}, { timestamps: true });

doctorSchema.index({ location: 1, specialty: 1, isActive: 1 });
doctorSchema.index({ hospitalId: 1, isActive: 1 });
doctorSchema.index({ hospitalName: 1, isActive: 1 });
doctorSchema.index({ searchKeywords: 1 });
doctorSchema.index({ visitFee: 1, isActive: 1 });

const Doctor = mongoose.model('Doctor', doctorSchema);

module.exports = Doctor;