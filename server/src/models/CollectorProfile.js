const mongoose = require('mongoose');

const collectorProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    vehicleType: {
      type: String,
      enum: ['tricycle', 'truck', 'handcart'],
      default: 'tricycle',
    },
    isOnline: { type: Boolean, default: false },
    // GeoJSON point. No defaults on purpose: a half-empty point breaks the geo index.
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number], default: undefined }, // [longitude, latitude]
    },
    locationUpdatedAt: Date,
    ratingAverage: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

collectorProfileSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('CollectorProfile', collectorProfileSchema);
