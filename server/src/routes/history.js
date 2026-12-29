const express = require('express');
const { z } = require('zod');
const { PickupRequest } = require('../models/PickupRequest');
const Rating = require('../models/Rating');
const { requireAuth } = require('../middleware/auth');
const { FINISHED_STATUSES, summarizeRatings, toHistoryItem } = require('../services/history');

const router = express.Router();
router.use(requireAuth);

const querySchema = z.object({
  // Start after this moment: pass the "nextBefore" of the previous page
  before: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

// US-13: a person's finished pickups, newest first. Works for residents and collectors.
router.get('/', async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
  }
  const { before, limit } = parsed.data;
  const role = req.user.role;

  const filter = {
    [role === 'resident' ? 'resident' : 'collector']: req.user.id,
    status: { $in: FINISHED_STATUSES },
  };
  if (before) filter.createdAt = { $lt: before };

  const requests = await PickupRequest.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('resident', 'name')
    .populate('collector', 'name');

  const ratings = await Rating.find(
    { request: { $in: requests.map((request) => request._id) } },
    'request from to score'
  );
  const summary = summarizeRatings(ratings, req.user.id);

  const items = requests.map((request) =>
    toHistoryItem(request, role, summary.get(String(request._id)))
  );
  const last = requests[requests.length - 1];
  res.json({
    items,
    // Send this back as ?before= to get the next page. Null means there is nothing older.
    nextBefore: requests.length === limit && last ? last.createdAt : null,
  });
});

module.exports = router;
