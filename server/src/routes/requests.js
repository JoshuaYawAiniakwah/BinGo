const express = require('express');
const mongoose = require('mongoose');
const {
  PickupRequest,
  ACTIVE_STATUSES,
  CANCELLABLE_STATUSES,
} = require('../models/PickupRequest');
const Offer = require('../models/Offer');
const Rating = require('../models/Rating');
const CollectorProfile = require('../models/CollectorProfile');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  createRequestSchema,
  statusUpdateSchema,
  ratingSchema,
} = require('../validators/request');
const { dispatchRequest } = require('../services/dispatch');
const { refreshCollectorRating } = require('../services/ratings');
const { notifyRequestUpdated, notifyOfferExpired } = require('../services/notify');

const router = express.Router();
router.use(requireAuth);

// US-6: a resident requests a pickup, and it is offered to the nearest collector
router.post('/', requireRole('resident'), async (req, res) => {
  const parsed = createRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
  }
  const { loadSize, latitude, longitude, address, notes, offeredPrice } = parsed.data;

  // Only one active request at a time
  const existing = await PickupRequest.exists({
    resident: req.user.id,
    status: { $in: ACTIVE_STATUSES },
  });
  if (existing) {
    return res.status(409).json({ error: 'You already have an active pickup request' });
  }

  const created = await PickupRequest.create({
    resident: req.user.id,
    loadSize,
    location: { type: 'Point', coordinates: [longitude, latitude] },
    address,
    notes,
    offeredPrice,
  });

  await dispatchRequest(created._id);

  // Reload: dispatch may have changed the status (for example, no collectors nearby)
  const request = await PickupRequest.findById(created._id);
  res.status(201).json({ request });
});

// My requests (as a resident) or my jobs (as a collector), newest first
router.get('/mine', async (req, res) => {
  const filter =
    req.user.role === 'resident' ? { resident: req.user.id } : { collector: req.user.id };
  const requests = await PickupRequest.find(filter).sort({ createdAt: -1 }).limit(50);
  res.json({ requests });
});

// One request, visible only to the two people involved
router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Request not found' });
  }
  const request = await PickupRequest.findById(req.params.id)
    .populate('resident', 'name phone')
    .populate('collector', 'name phone');

  const isParticipant =
    request &&
    (String(request.resident._id) === req.user.id ||
      (request.collector && String(request.collector._id) === req.user.id));

  // Same 404 for "doesn't exist" and "not yours", so ids can't be probed
  if (!isParticipant) return res.status(404).json({ error: 'Request not found' });
  res.json({ request });
});

// US-7: a resident cancels before the collector arrives
router.post('/:id/cancel', requireRole('resident'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Request not found' });
  }
  const existing = await PickupRequest.findOne({
    _id: req.params.id,
    resident: req.user.id,
  });
  if (!existing) return res.status(404).json({ error: 'Request not found' });

  if (!CANCELLABLE_STATUSES.includes(existing.status)) {
    return res.status(409).json({ error: `Cannot cancel a request that is ${existing.status}` });
  }

  // Conditional update: only cancel if the status is still cancellable right now
  const request = await PickupRequest.findOneAndUpdate(
    { _id: existing._id, status: { $in: CANCELLABLE_STATUSES } },
    { status: 'cancelled', cancelledAt: new Date() },
    { returnDocument: 'after' }
  );
  if (!request) {
    return res.status(409).json({ error: 'This request can no longer be cancelled' });
  }

  // Any offer still waiting for an answer is now void
  const pending = await Offer.find({ request: request._id, status: 'pending' });
  await Offer.updateMany({ request: request._id, status: 'pending' }, { status: 'expired' });
  pending.forEach((offer) => notifyOfferExpired(offer, request));
  notifyRequestUpdated(request);
  res.json({ request });
});

// ---- Pickup lifecycle -------------------------------------------------------

// The only legal order: accepted -> on_the_way -> arrived -> collected -> completed
const PREVIOUS_STATUS = { on_the_way: 'accepted', arrived: 'on_the_way', collected: 'arrived' };
const STATUS_TIME_FIELD = {
  on_the_way: 'onTheWayAt',
  arrived: 'arrivedAt',
  collected: 'collectedAt',
};

// After a conditional update fails: 404 if the request isn't theirs, otherwise 409
async function notFoundOrConflict(res, id, ownerFilter, conflictMessage) {
  const exists = await PickupRequest.exists({ _id: id, ...ownerFilter });
  if (!exists) return res.status(404).json({ error: 'Request not found' });
  return res.status(409).json({ error: conflictMessage });
}

// US-11 / US-12: the collector moves the job forward one step at a time
router.post('/:id/status', requireRole('collector'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Request not found' });
  }
  const parsed = statusUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
  }
  const { status } = parsed.data;

  // The filter only matches if the request is in the one status that may lead here
  const request = await PickupRequest.findOneAndUpdate(
    { _id: req.params.id, collector: req.user.id, status: PREVIOUS_STATUS[status] },
    { status, [STATUS_TIME_FIELD[status]]: new Date() },
    { returnDocument: 'after' }
  );
  if (!request) {
    return notFoundOrConflict(
      res,
      req.params.id,
      { collector: req.user.id },
      `This request cannot move to ${status} from its current status`
    );
  }
  notifyRequestUpdated(request);
  res.json({ request });
});

// Cash: the collector records that they were paid
router.post('/:id/payment', requireRole('collector'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Request not found' });
  }
  const request = await PickupRequest.findOneAndUpdate(
    {
      _id: req.params.id,
      collector: req.user.id,
      status: { $in: ['collected', 'completed'] },
      paymentStatus: 'unpaid',
    },
    { paymentStatus: 'paid', paidAt: new Date() },
    { returnDocument: 'after' }
  );
  if (!request) {
    return notFoundOrConflict(
      res,
      req.params.id,
      { collector: req.user.id },
      'Payment can only be recorded after collection, and only once'
    );
  }
  notifyRequestUpdated(request);
  res.json({ request });
});

// US-12: the resident confirms the waste was collected, which closes the job
router.post('/:id/confirm', requireRole('resident'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Request not found' });
  }
  const request = await PickupRequest.findOneAndUpdate(
    { _id: req.params.id, resident: req.user.id, status: 'collected' },
    { status: 'completed', completedAt: new Date() },
    { returnDocument: 'after' }
  );
  if (!request) {
    return notFoundOrConflict(
      res,
      req.params.id,
      { resident: req.user.id },
      'You can only confirm a request after the collector marks it collected'
    );
  }
  notifyRequestUpdated(request);
  res.json({ request });
});

// US-11: where is my collector? (the live feed is the collector:location socket event)
router.get('/:id/tracking', requireRole('resident'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Request not found' });
  }
  const request = await PickupRequest.findOne({ _id: req.params.id, resident: req.user.id });
  if (!request) return res.status(404).json({ error: 'Request not found' });

  const trackable = ['accepted', 'on_the_way', 'arrived'];
  if (!request.collector || !trackable.includes(request.status)) {
    return res.status(409).json({ error: 'Tracking is not available for this request' });
  }
  const profile = await CollectorProfile.findOne(
    { user: request.collector },
    'location locationUpdatedAt vehicleType'
  );
  res.json({
    status: request.status,
    collector: {
      location: profile ? profile.location : null,
      locationUpdatedAt: profile ? profile.locationUpdatedAt : null,
      vehicleType: profile ? profile.vehicleType : null,
    },
  });
});

// US-14: after a completed pickup, each side can rate the other once
router.post('/:id/rating', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Request not found' });
  }
  const parsed = ratingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
  }

  const request = await PickupRequest.findById(req.params.id);
  const isResident = request && String(request.resident) === req.user.id;
  const isCollector =
    request && request.collector && String(request.collector) === req.user.id;
  if (!isResident && !isCollector) {
    return res.status(404).json({ error: 'Request not found' });
  }
  if (request.status !== 'completed') {
    return res.status(409).json({ error: 'You can only rate a completed pickup' });
  }

  const to = isResident ? request.collector : request.resident;
  let rating;
  try {
    rating = await Rating.create({
      request: request._id,
      from: req.user.id,
      to,
      score: parsed.data.score,
      comment: parsed.data.comment,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'You already rated this pickup' });
    }
    throw err;
  }

  if (isResident) await refreshCollectorRating(to);
  res.status(201).json({ rating });
});

module.exports = router;
