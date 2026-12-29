const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        index: true
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    googleId: {
        type: String,
        unique: true,
        sparse: true,
        default: null
    },

    role: {
        type: String,
        default: "user",
        required: true
    },

    // Account Status
    accountStatus: {
        type: String,
        enum: ["active", "blocked"],
        default: "active",
        index: true
    },

    // Subscription Status
    subscriptionStatus: {
        type: String,
        enum: ["inactive", "active", "expired", "cancelled"],
        default: "inactive",
        index: true
    },

    subscriptionPlan: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "SubscriptionPlan",
        default: null
    },

    subscriptionStartDate: {
        type: Date,
        default: null
    },

    subscriptionEndDate: {
        type: Date,
        default: null,
        index: true
    },

    fcmTokens: {
        type: [String],
        default: []
    },

    pushNotificationsEnabled: {
        type: Boolean,
        default: true
    },

}, {
    timestamps: true
});

// Additional indexes
userSchema.index({ createdAt: -1 });

module.exports = mongoose.model("User", userSchema);
