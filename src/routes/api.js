'use strict';
const express = require('express');
const db = require('../db');
const { isISODate } = require('../util');

const router = express.Router();

router.get('/prices', (req, res) => {
  const date = isISODate(req.query.date) ? db.latestPriceDate(req.query.date) : db.latestPriceDate();
  res.set('Cache-Control', 'public, max-age=300');
  res.json({
    date,
    updated_at: date ? db.lastUpdatedAt(date) : null,
    items: db.board(date).map((r) => ({
      code: r.code, slug: r.slug, name: r.name, category: r.category_name, unit: r.unit, origin: r.origin,
      wholesale: r.wholesale, retail: r.retail, previous: r.prev, change: r.change,
    })),
  });
});

router.get('/products/:slug/history', (req, res) => {
  const p = db.productBySlug(req.params.slug);
  if (!p || !p.active) return res.status(404).json({ error: 'Không tìm thấy mặt hàng' });
  const days = Math.min(365, Math.max(7, parseInt(req.query.days, 10) || 90));
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ product: { name: p.name, unit: p.unit }, history: db.history(p.id, days) });
});

module.exports = router;
