const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    refPath: 'recipientModel'
  },
  recipientModel: {
    type: String,
    required: true,
    enum: ['User', 'Admin', 'HospitalAdmin']
  },

  sender: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'senderModel',
    default: null 
  },
  senderModel: {
    type: String,
    enum: ['User', 'Admin', 'HospitalAdmin'],
    default: null
  },

  type: {
    type: String,
    required: true,
    enum: ['NEW_BOOKING', 'BOOKING_CONFIRMED', 'BOOKING_COMPLETED', 'BOOKING_CANCELLED', 'GENERAL']
  },

  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },

  relatedId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
    default: null
  },

  isRead: {
    type: Boolean,
    default: false
  }

}, {
  timestamps: true
});

notificationSchema.index({ recipient: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);