const mongoose = require("mongoose");

const hospitalSchema = new mongoose.Schema({
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ClinicAdmin',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  type: {
    type: String,
    enum: ['হাসপাতাল', 'ক্লিনিক', 'ডায়াগনস্টিক সেন্টার', 'মেডিকেল কলেজ'],
    default: 'হাসপাতাল',
    index: true
  },
  regNumber: {
    type: String,
    trim: true,
    unique: true,
    sparse: true,
    default: ''
  },
  logoUrl: {
    type: String,
    default: ''
  },
  bannerUrl: {
    type: String,
    default: ''
  },
  bkashNo: {
    type: String,
    default: ''
  },
  nagadNo: {
    type: String,
    default: ''
  },

  description: {
    type: String,
    trim: true,
    default: ''
  },

  contact: {
    hotline: { type: String, default: '' },
    reception: { type: String, default: '' },
    ambulanceNumber: { type: String, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    website: { type: String, trim: true, default: '' }
  },

  location: {
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true, index: true },
    area: { type: String, required: true, trim: true, index: true },
    coordinates: {
      lat: { type: Number, default: 0 },
      lng: { type: Number, default: 0 }
    }
  },

  departments: [{
    type: String,
    trim: true
  }],
  facilities: [{
    type: String,
    trim: true
  }],

  operatingHours: {
    emergency: { type: String, default: '২৪ ঘণ্টা খোলা' },
    opd: { type: String, default: '' }
  },

  pricingInfo: {
    serviceCharge: {
      type: Number,
      default: 0
    },
    doctorVisitRange: { type: String, default: '' },
    cabinRentPerDay: { type: String, default: '' }
  },

  bedInformation: {
    totalBeds: { type: Number, default: 0 },
    icuBeds: { type: Number, default: 0 }
  },

  hasBloodBank: {
    type: Boolean,
    default: false
  },
  supportedInsurances: [{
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
}, {
  timestamps: true
});


hospitalSchema.index({ adminId: 1, isActive: 1 });
hospitalSchema.index({ "location.city": 1, "location.area": 1 });
hospitalSchema.index({ "location.area": 1, departments: 1 });

hospitalSchema.index({ name: 'text', "location.city": 'text', "location.area": 'text' });
hospitalSchema.index({ type: 1, isActive: 1 });
hospitalSchema.index({ facilities: 1 });

const Hospital = mongoose.model('Hospital', hospitalSchema);

module.exports = Hospital;