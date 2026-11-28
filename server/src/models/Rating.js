const mongoose = require('mongoose');

const ratingSchema = new mongoose.Schema(
  {
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PickupRequest',
      required: true,
    },
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    score: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true }
);

// One rating per person per job
ratingSchema.index({ request: 1, from: 1 }, { unique: true });

module.exports = mongoose.model('Rating', ratingSchema);
