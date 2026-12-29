const mongoose = require("mongoose");

const serialPatientSchema = new mongoose.Schema({
  serialNo: { 
    type: Number, 
    required: true,
    index: true
  },
  patientName: { 
    type: String, 
    trim: true, 
    default: '' 
  },
  patientPhone: { 
    type: String, 
    trim: true, 
    default: '' 
  },
  status: { 
    type: String, 
    enum: ['available', 'temporarily_frozen', 'booked', 'cancelled'], 
    default: 'available',
    index: true
  },
  frozenAt: { 
    type: Date, 
    default: null 
  }, 
  frozenByUserId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    default: null 
  },
  bookedAt: { 
    type: Date, 
    default: null 
  }
}, { _id: true });

const dailySerialSchema = new mongoose.Schema({
  adminId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'ClinicAdmin', 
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
  doctorId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Doctor', 
    required: true,
    index: true 
  },
  doctorName: { 
    type: String, 
    required: true, 
    trim: true,
    index: true 
  },
  date: { 
    type: String, 
    required: true, 
    index: true 
  },
  dayOfWeek: { 
    type: String, 
    required: true, 
    trim: true,
    index: true 
  },
  maxCapacity: { 
    type: Number, 
    required: true, 
    default: 30 
  },
  currentSerialRunning: { 
    type: Number, 
    default: 1
  },
  isAvailable: { 
    type: Boolean, 
    default: true 
  },
  serials: [serialPatientSchema] 
}, { timestamps: true });


dailySerialSchema.index({ hospitalId: 1, doctorId: 1, date: 1 }, { unique: true });
dailySerialSchema.index({ adminId: 1, date: 1 });
dailySerialSchema.index({ hospitalName: 1, doctorName: 1, date: 1 });
dailySerialSchema.index({ hospitalName: 'text', doctorName: 'text', dayOfWeek: 'text' });

const DailySerial = mongoose.model('DailySerial', dailySerialSchema);

module.exports = DailySerial;