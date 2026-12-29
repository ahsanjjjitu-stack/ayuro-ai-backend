const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
    role: {
        type: String,
        enum: ['user', 'model'],
        required: true
    },
    text: {
        type: String,
        required: true
    },
    
    isFreezeSuccess: {
        type: Boolean,
        default: false
    },
    payload: {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', default: null },
        hospitalName: { type: String, default: null },
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
        doctorName: { type: String, default: null },
        dailySerialId: { type: mongoose.Schema.Types.ObjectId, ref: 'DailySerial', default: null },
        serialId: { type: mongoose.Schema.Types.ObjectId, default: null },
        serialNo: { type: Number, default: null },
        date: { type: String, default: null },
        expiresInMinutes: { type: Number, default: null }
    },
    timestamp: {
        type: Date,
        default: Date.now
    }
});

const chatSessionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    title: {
        type: String,
        trim: true,
        default: 'New Chat'
    },
    messages: [messageSchema]
}, {
    timestamps: true
});

chatSessionSchema.index({ userId: 1, updatedAt: -1 });

module.exports = mongoose.model('ChatSession', chatSessionSchema);