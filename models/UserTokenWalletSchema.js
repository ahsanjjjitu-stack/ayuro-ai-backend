const mongoose = require('mongoose');

const userTokenWalletSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    dailyFreeTokenLimit: {
      type: Number,
      default: 35000,
      min: 0,
    },
    dailyFreeTokensUsed: {
      type: Number,
      default: 0,
      min: 0,
    },
    paidTokensRemaining: {
      type: Number,
      default: 0,
      min: 0,
    },
    paidTokensPurchasedAllTime: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastResetDate: {
      type: String,
      required: true,
      index: true,
    },
    totalTokensUsedAllTime: {
      type: Number,
      default: 0,
      min: 0,
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
    lastPurchaseAt: {
      type: Date,
      default: null,
    },
    lastTrxId: {
      type: String,
      default: null,
      trim: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

userTokenWalletSchema.virtual('dailyFreeTokensRemaining').get(function () {
  return Math.max(0, (this.dailyFreeTokenLimit || 0) - (this.dailyFreeTokensUsed || 0));
});


userTokenWalletSchema.virtual('totalAvailableTokens').get(function () {
  return this.dailyFreeTokensRemaining + (this.paidTokensRemaining || 0);
});

const UserTokenWallet = mongoose.model('UserTokenWallet', userTokenWalletSchema);

module.exports = UserTokenWallet;