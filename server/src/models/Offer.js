const mongoose = require('mongoose');

const OFFER_STATUSES = ['pending', 'accepted', 'declined', 'countered', 'expired'];

const offerSchema = new mongoose.Schema(
  {
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PickupRequest',
      required: true,
      index: true,
    },
    collector: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    round: { type: Number, required: true, min: 1, max: 3 },
    offeredBy: { type: String, enum: ['resident', 'collector'], required: true },
    // In pesewas
    price: { type: Number, required: true, min: 1 },
    status: { type: String, enum: OFFER_STATUSES, default: 'pending' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// Used by the expiry sweep and the collector's inbox
offerSchema.index({ status: 1, expiresAt: 1 });
offerSchema.index({ collector: 1, status: 1 });

module.exports = mongoose.model('Offer', offerSchema);
