
const mongoose = require("mongoose");

const clinicAdminSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true
    },

    fcmTokens: {
      type: [String],
      default: []
    },

    pushNotificationsEnabled: {
      type: Boolean,
      default: true
    },

    role: {
      type: String,
      default: "admin",
      enum: ["admin"]
    },

    // Admin Approval Status
    status: {
      type: String,
      enum: ["pending", "approved", "blocked"],
      default: "approved",
      index: true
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
    }

  },
  {
    timestamps: true
  }
);

clinicAdminSchema.index({ createdAt: -1 });

module.exports = mongoose.model("ClinicAdmin", clinicAdminSchema);
