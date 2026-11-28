const express = require('express');
const mongoose = require('mongoose');
const {
  PickupRequest,
  ACTIVE_STATUSES,
  CANCELLABLE_STATUSES,
} = require('../models/PickupRequest');
const Offer = require('../models/Offer');
const { requireAuth, requireRole } = require('../middleware/auth');
const { createRequestSchema } = require('../validators/request');
const { dispatchRequest } = require('../services/dispatch');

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
    { new: true }
  );
  if (!request) {
    return res.status(409).json({ error: 'This request can no longer be cancelled' });
  }

  // Any offer still waiting for an answer is now void
  await Offer.updateMany({ request: request._id, status: 'pending' }, { status: 'expired' });
  res.json({ request });
});

module.exports = router;
