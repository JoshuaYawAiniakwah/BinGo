const mongoose = require('mongoose');

const LOAD_SIZES = ['small', 'half', 'full', 'extra_large'];
const STATUSES = [
  'searching',
  'accepted',
  'on_the_way',
  'arrived',
  'collected',
  'completed',
  'cancelled',
  'no_collectors_found',
];
// A request in any of these states still "counts" as the resident's current request.
const ACTIVE_STATUSES = ['searching', 'accepted', 'on_the_way', 'arrived', 'collected'];
// The resident may cancel until the collector arrives.
const CANCELLABLE_STATUSES = ['searching', 'accepted', 'on_the_way'];
// While a job is in one of these states, the resident can see the collector move.
const TRACKABLE_STATUSES = ['accepted', 'on_the_way', 'arrived'];

const pickupRequestSchema = new mongoose.Schema(
  {
    resident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    collector: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    loadSize: { type: String, enum: LOAD_SIZES, required: true },
    location: {
      type: { type: String, enum: ['Point'], required: true },
      coordinates: { type: [Number], required: true }, // [longitude, latitude]
    },
    address: { type: String, trim: true, maxlength: 200 },
    notes: { type: String, trim: true, maxlength: 500 },
    status: { type: String, enum: STATUSES, default: 'searching', index: true },
    // Money is stored in pesewas (GH₵12.50 = 1250)
    offeredPrice: { type: Number, required: true, min: 1 }, // resident's opening offer
    agreedPrice: { type: Number, default: null }, // set when a price is locked
    paymentMethod: { type: String, enum: ['cash'], default: 'cash' },
    paymentStatus: { type: String, enum: ['unpaid', 'paid'], default: 'unpaid' },
    acceptedAt: Date,
    onTheWayAt: Date,
    arrivedAt: Date,
    collectedAt: Date,
    completedAt: Date,
    cancelledAt: Date,
    paidAt: Date,
  },
  { timestamps: true }
);

pickupRequestSchema.index({ location: '2dsphere' });
// Finds a collector's current job quickly
pickupRequestSchema.index({ collector: 1, status: 1 });

const PickupRequest = mongoose.model('PickupRequest', pickupRequestSchema);

module.exports = {
  PickupRequest,
  LOAD_SIZES,
  STATUSES,
  ACTIVE_STATUSES,
  CANCELLABLE_STATUSES,
  TRACKABLE_STATUSES,
};
