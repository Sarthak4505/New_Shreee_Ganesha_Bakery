import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { fileURLToPath } from 'url';
import { db } from './db.js';

function getLanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// ==========================================
// Real-time Server-Sent Events (SSE) Clients
// ==========================================
const sseClients = new Set();

function broadcastEvent(eventName, payload) {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, ts: new Date().toISOString() })}\n\n`);

  sseClients.add(res);
  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

// Helper to create & broadcast a notification
async function pushNotification({ type, title, message, orderId = null, hotelName = null }) {
  const notif = {
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    type,
    title,
    message,
    orderId,
    hotelName,
    read: false,
    createdAt: new Date().toISOString(),
  };
  await db.insert('notifications', notif);
  broadcastEvent('notification', notif);
  return notif;
}

function getTodayStr() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 10);
}

// ==========================================
// Bootstrap / Summary
// ==========================================
app.get('/api/health', async (_req, res) => {
  const status = await db.getStatus();
  res.json({ ok: true, db: status.mode, mongoConnected: status.mongoConnected });
});

app.get('/api/network-info', (req, res) => {
  const ips = getLanIps();
  const primaryIp = ips[0] || null;
  const hostHeader = req.get('host') || `localhost:${PORT}`;
  const isLocalHost = hostHeader.startsWith('localhost') || hostHeader.startsWith('127.0.0.1');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const publicBaseUrl =
    !isLocalHost && hostHeader
      ? `${proto}://${hostHeader}`
      : primaryIp
      ? `http://${primaryIp}:${PORT}`
      : `http://localhost:${PORT}`;

  res.json({
    port: PORT,
    primaryIp,
    allIps: ips,
    isPublicHosted: !isLocalHost && !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostHeader),
    ownerUrl: publicBaseUrl,
    hotelUrl: `${publicBaseUrl}/hotel`,
  });
});

// Scoped endpoint for a specific hotel on /hotel so hotels only see their own orders
app.get('/api/hotel-portal/orders', async (req, res) => {
  try {
    const { hotelId, hotelName } = req.query;
    let orders = await db.getAll('hotelOrders');
    if (hotelId) {
      orders = orders.filter((o) => o.hotelId === hotelId);
    } else if (hotelName && String(hotelName).trim()) {
      const target = String(hotelName).trim().toLowerCase();
      orders = orders.filter((o) => (o.hotelName || '').toLowerCase() === target);
    } else {
      return res.json([]);
    }
    orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(orders.slice(0, 30));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/settings', async (_req, res) => {
  try {
    const settings = await db.getSettings();
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/settings', async (req, res) => {
  try {
    const allowed = [
      'bakeryName',
      'bakeryMarathiName',
      'ownerName',
      'phone',
      'address',
      'upiId',
      'defaultLadiRate',
      'currency',
    ];
    const patch = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) patch[k] = req.body[k];
    }
    if (patch.defaultLadiRate !== undefined) {
      patch.defaultLadiRate = Math.max(1, Number(patch.defaultLadiRate) || 14);
    }
    const updated = await db.updateSettings(patch);
    broadcastEvent('settings_updated', updated);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// Hotels CRUD
// ==========================================
app.get('/api/hotels', async (_req, res) => {
  try {
    const hotels = await db.getAll('hotels');
    hotels.sort((a, b) => a.name.localeCompare(b.name));
    res.json(hotels);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/hotels', async (req, res) => {
  try {
    const { name, ownerName = '', phone = '', address = '', defaultLadi = 20 } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'Hotel name is required' });
    const hotel = {
      id: `htl-${Date.now()}`,
      name: name.trim(),
      ownerName: ownerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      defaultLadi: Math.max(1, Number(defaultLadi) || 20),
      createdAt: new Date().toISOString(),
    };
    await db.insert('hotels', hotel);
    broadcastEvent('data_changed', { entity: 'hotels' });
    res.status(201).json(hotel);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/hotels/:id', async (req, res) => {
  try {
    const { name, ownerName, phone, address, defaultLadi } = req.body;
    const patch = {};
    if (name !== undefined) patch.name = String(name).trim();
    if (ownerName !== undefined) patch.ownerName = String(ownerName).trim();
    if (phone !== undefined) patch.phone = String(phone).trim();
    if (address !== undefined) patch.address = String(address).trim();
    if (defaultLadi !== undefined) patch.defaultLadi = Math.max(1, Number(defaultLadi) || 1);
    const updated = await db.update('hotels', req.params.id, patch);
    if (!updated) return res.status(404).json({ error: 'Hotel not found' });
    broadcastEvent('data_changed', { entity: 'hotels' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/hotels/:id', async (req, res) => {
  try {
    const ok = await db.remove('hotels', req.params.id);
    if (!ok) return res.status(404).json({ error: 'Hotel not found' });
    broadcastEvent('data_changed', { entity: 'hotels' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// Hotel Orders & Delivery QR Verification
// ==========================================
app.get('/api/orders', async (req, res) => {
  try {
    let orders = await db.getAll('hotelOrders');
    const { date, hotelId, status, from, to } = req.query;
    if (date) orders = orders.filter((o) => o.deliveryDate === date);
    if (hotelId && hotelId !== 'all') orders = orders.filter((o) => o.hotelId === hotelId);
    if (status && status !== 'all') orders = orders.filter((o) => o.status === status);
    if (from) orders = orders.filter((o) => o.deliveryDate >= from);
    if (to) orders = orders.filter((o) => o.deliveryDate <= to);
    orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const settings = await db.getSettings();
    let {
      hotelId,
      hotelName,
      phone = '',
      ladiQty = 0,
      extraItems = [],
      deliveryDate,
      deliverySlot,
      notes = '',
      ratePerLadi,
      source = 'owner',
    } = req.body;

    const qty = Math.max(0, Number(ladiQty) || 0);
    const cleanItems = Array.isArray(extraItems)
      ? extraItems
          .map((it) => {
            const itemQty = Math.max(0, Number(it.qty) || 0);
            const itemRate = Math.max(0, Number(it.rate) || 0);
            return {
              productId: it.productId || '',
              name: String(it.name || 'Item').trim(),
              rate: itemRate,
              qty: itemQty,
              subtotal: Number((itemQty * itemRate).toFixed(2)),
            };
          })
          .filter((it) => it.qty > 0)
      : [];

    if (qty === 0 && cleanItems.length === 0) {
      return res.status(400).json({ error: 'Please order at least 1 ladi or 1 bakery item.' });
    }

    let hotel = hotelId ? await db.getById('hotels', hotelId) : null;
    if (!hotel && hotelName && hotelName.trim()) {
      const allHotels = await db.getAll('hotels');
      hotel = allHotels.find((h) => h.name.toLowerCase() === hotelName.trim().toLowerCase());
      if (!hotel) {
        hotel = {
          id: `htl-${Date.now()}`,
          name: hotelName.trim(),
          ownerName: '',
          phone: String(phone || '').trim(),
          address: '',
          defaultLadi: qty || 20,
          createdAt: new Date().toISOString(),
        };
        await db.insert('hotels', hotel);
      } else if (phone && !hotel.phone) {
        hotel = await db.update('hotels', hotel.id, { phone: String(phone).trim() });
      }
    }
    if (!hotel) return res.status(400).json({ error: 'Please select or enter a hotel name' });

    const rate = Math.max(1, Number(ratePerLadi) || Number(settings.defaultLadiRate) || 14);
    const ladiAmount = Number((qty * rate).toFixed(2));
    const itemsAmount = Number(cleanItems.reduce((s, it) => s + it.subtotal, 0).toFixed(2));
    const totalAmount = Number((ladiAmount + itemsAmount).toFixed(2));

    const id = `ORD-${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
    const qrToken = crypto.randomBytes(6).toString('hex').toUpperCase();
    const order = {
      id,
      hotelId: hotel.id,
      hotelName: hotel.name,
      phone: String(phone || hotel.phone || '').trim(),
      ladiQty: qty,
      ratePerLadi: rate,
      ladiAmount,
      extraItems: cleanItems,
      itemsAmount,
      totalAmount,
      deliveryDate: deliveryDate || getTodayStr(),
      deliverySlot: deliverySlot || 'Morning (6:00 AM)',
      notes: String(notes || '').trim(),
      source,
      status: 'pending',
      paymentStatus: 'unpaid',
      paymentMethod: '',
      qrToken,
      createdAt: new Date().toISOString(),
      acceptedAt: null,
      deliveredAt: null,
      verifiedAt: null,
    };

    await db.insert('hotelOrders', order);

    const parts = [];
    if (qty > 0) parts.push(`${qty} ladi`);
    if (cleanItems.length > 0) {
      parts.push(cleanItems.map((it) => `${it.qty}× ${it.name}`).join(', '));
    }

    await pushNotification({
      type: 'new_order',
      title: source === 'hotel_portal' ? 'New Hotel App Order!' : 'New Hotel Order',
      message: `${hotel.name} ordered ${parts.join(' + ')} (₹${order.totalAmount}) for ${order.deliverySlot}.`,
      orderId: order.id,
      hotelName: hotel.name,
    });
    broadcastEvent('order_updated', order);
    res.status(201).json(order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Accept / Reject / Deliver order transitions
app.patch('/api/orders/:id/status', async (req, res) => {
  try {
    const { status, paymentStatus, paymentMethod } = req.body;
    const order = await db.getById('hotelOrders', req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const now = new Date().toISOString();
    const patch = {};
    if (status) {
      patch.status = status;
      if (status === 'accepted' && !order.acceptedAt) patch.acceptedAt = now;
      if (status === 'delivered' && !order.deliveredAt) patch.deliveredAt = now;
      if (status === 'verified' && !order.verifiedAt) patch.verifiedAt = now;
    }
    if (paymentStatus) patch.paymentStatus = paymentStatus;
    if (paymentMethod !== undefined) patch.paymentMethod = paymentMethod;

    const updated = await db.update('hotelOrders', req.params.id, patch);

    if (status === 'accepted') {
      await pushNotification({
        type: 'order_accepted',
        title: 'Order Accepted',
        message: `Accepted ${order.hotelName}'s order of ${order.ladiQty} ladi.`,
        orderId: order.id,
        hotelName: order.hotelName,
      });
    } else if (status === 'delivered') {
      await pushNotification({
        type: 'qr_generated',
        title: 'Delivery QR Ready',
        message: `Delivery QR scanner generated for ${order.hotelName} (${order.ladiQty} ladi). Waiting for scan.`,
        orderId: order.id,
        hotelName: order.hotelName,
      });
    }

    broadcastEvent('order_updated', updated);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Verify Delivery by Order ID or QR Token (called when QR code is scanned!)
async function handleVerifyOrder(order, res) {
  if (!order) return res.status(404).json({ error: 'Invalid QR code / Order not found' });
  const alreadyVerified = order.status === 'verified';
  const now = new Date().toISOString();
  const updated = alreadyVerified
    ? order
    : await db.update('hotelOrders', order.id, {
        status: 'verified',
        deliveredAt: order.deliveredAt || now,
        verifiedAt: now,
      });

  if (!alreadyVerified) {
    await pushNotification({
      type: 'delivery_verified',
      title: 'Delivery QR Scanned! ✓',
      message: `${order.hotelName} scanned QR code and confirmed delivery of ${order.ladiQty} ladi (₹${order.totalAmount}).`,
      orderId: order.id,
      hotelName: order.hotelName,
    });
    broadcastEvent('order_verified', updated);
  }
  return res.json({ ok: true, alreadyVerified, order: updated });
}

app.post('/api/orders/:id/verify', async (req, res) => {
  try {
    const order = await db.getById('hotelOrders', req.params.id);
    await handleVerifyOrder(order, res);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/orders/verify-token', async (req, res) => {
  try {
    let { token } = req.body;
    if (!token) return res.status(400).json({ error: 'QR token is required' });
    token = String(token).trim();

    // Support scanning full URL, JSON payload, or bare token/order ID
    if (token.startsWith('{')) {
      try {
        const parsed = JSON.parse(token);
        token = parsed.token || parsed.qrToken || parsed.orderId || token;
      } catch {
        // leave as raw
      }
    } else if (token.includes('/verify/')) {
      token = token.split('/verify/').pop().split(/[?#]/)[0];
    }

    const orders = await db.getAll('hotelOrders');
    const order = orders.find(
      (o) =>
        o.qrToken?.toUpperCase() === token.toUpperCase() ||
        o.id?.toUpperCase() === token.toUpperCase()
    );
    await handleVerifyOrder(order, res);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/orders/by-token/:token', async (req, res) => {
  try {
    const token = req.params.token.trim().toUpperCase();
    const orders = await db.getAll('hotelOrders');
    const order = orders.find(
      (o) => o.qrToken?.toUpperCase() === token || o.id?.toUpperCase() === token
    );
    if (!order) return res.status(404).json({ error: 'Order not found for this QR code' });
    res.json(order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/orders/:id', async (req, res) => {
  try {
    const ok = await db.remove('hotelOrders', req.params.id);
    if (!ok) return res.status(404).json({ error: 'Order not found' });
    broadcastEvent('data_changed', { entity: 'orders' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// Analytics (Day / Week / Month Graphs per Hotel)
// ==========================================
app.get('/api/analytics/hotel-ladi', async (req, res) => {
  try {
    const { hotelId = 'all', range = 'day' } = req.query;
    const allOrders = await db.getAll('hotelOrders');
    const settings = await db.getSettings();
    const validOrders = allOrders.filter((o) => o.status !== 'rejected');
    const filtered =
      hotelId && hotelId !== 'all' ? validOrders.filter((o) => o.hotelId === hotelId) : validOrders;

    let series = [];
    const now = new Date();

    if (range === 'day') {
      // Last 14 days daily breakdown
      const map = new Map();
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        map.set(key, { key, label, ladi: 0, amount: 0, orders: 0 });
      }
      for (const o of filtered) {
        if (map.has(o.deliveryDate)) {
          const entry = map.get(o.deliveryDate);
          entry.ladi += Number(o.ladiQty) || 0;
          entry.amount += Number(o.totalAmount) || 0;
          entry.orders += 1;
        }
      }
      series = Array.from(map.values());
    } else if (range === 'week') {
      // Last 8 weeks breakdown
      const buckets = [];
      for (let w = 7; w >= 0; w--) {
        const end = new Date(now);
        end.setDate(end.getDate() - w * 7);
        const start = new Date(end);
        start.setDate(start.getDate() - 6);
        const startStr = start.toISOString().slice(0, 10);
        const endStr = end.toISOString().slice(0, 10);
        const label = `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} - ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
        buckets.push({ key: `${startStr}_${endStr}`, startStr, endStr, label, ladi: 0, amount: 0, orders: 0 });
      }
      for (const o of filtered) {
        const b = buckets.find((x) => o.deliveryDate >= x.startStr && o.deliveryDate <= x.endStr);
        if (b) {
          b.ladi += Number(o.ladiQty) || 0;
          b.amount += Number(o.totalAmount) || 0;
          b.orders += 1;
        }
      }
      series = buckets.map(({ key, label, ladi, amount, orders }) => ({ key, label, ladi, amount, orders }));
    } else {
      // Last 6 months breakdown
      const map = new Map();
      for (let m = 5; m >= 0; m--) {
        const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        map.set(key, { key, label, ladi: 0, amount: 0, orders: 0 });
      }
      for (const o of filtered) {
        const monthKey = (o.deliveryDate || '').slice(0, 7);
        if (map.has(monthKey)) {
          const entry = map.get(monthKey);
          entry.ladi += Number(o.ladiQty) || 0;
          entry.amount += Number(o.totalAmount) || 0;
          entry.orders += 1;
        }
      }
      series = Array.from(map.values());
    }

    // Per-hotel comparison (last 30 days)
    const thirtyAgo = new Date(now);
    thirtyAgo.setDate(thirtyAgo.getDate() - 30);
    const thirtyStr = thirtyAgo.toISOString().slice(0, 10);
    const byHotelMap = new Map();
    for (const o of validOrders) {
      if (o.deliveryDate < thirtyStr) continue;
      const cur = byHotelMap.get(o.hotelId) || {
        hotelId: o.hotelId,
        hotelName: o.hotelName,
        ladi: 0,
        amount: 0,
        orders: 0,
      };
      cur.ladi += Number(o.ladiQty) || 0;
      cur.amount += Number(o.totalAmount) || 0;
      cur.orders += 1;
      byHotelMap.set(o.hotelId, cur);
    }
    const hotelBreakdown = Array.from(byHotelMap.values()).sort((a, b) => b.ladi - a.ladi);

    const totalLadi = series.reduce((sum, s) => sum + s.ladi, 0);
    const totalAmount = series.reduce((sum, s) => sum + s.amount, 0);
    const totalOrders = series.reduce((sum, s) => sum + s.orders, 0);
    const nonZero = series.filter((s) => s.ladi > 0).length || 1;
    const avgLadi = Math.round(totalLadi / nonZero);

    res.json({
      range,
      hotelId,
      ratePerLadi: settings.defaultLadiRate || 14,
      series,
      hotelBreakdown,
      summary: { totalLadi, totalAmount, totalOrders, avgLadi },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// End-of-Day Settlement
// ==========================================
app.get('/api/eod', async (req, res) => {
  try {
    const date = req.query.date || getTodayStr();
    const settings = await db.getSettings();
    const rate = Number(req.query.rate) || Number(settings.defaultLadiRate) || 14;
    const orders = (await db.getAll('hotelOrders')).filter(
      (o) => o.deliveryDate === date && o.status !== 'rejected'
    );

    const byHotel = new Map();
    for (const o of orders) {
      const cur = byHotel.get(o.hotelId) || {
        hotelId: o.hotelId,
        hotelName: o.hotelName,
        ladiQty: 0,
        itemsAmount: 0,
        ordersCount: 0,
        verifiedCount: 0,
        paidCount: 0,
        orderIds: [],
        amount: 0,
      };
      cur.ladiQty += Number(o.ladiQty) || 0;
      cur.itemsAmount += Number(o.itemsAmount) || 0;
      cur.ordersCount += 1;
      if (o.status === 'verified') cur.verifiedCount += 1;
      if (o.paymentStatus === 'paid') cur.paidCount += 1;
      cur.orderIds.push(o.id);
      cur.amount = cur.ladiQty * rate + cur.itemsAmount;
      byHotel.set(o.hotelId, cur);
    }

    const breakdown = Array.from(byHotel.values()).sort((a, b) => b.amount - a.amount);
    const totalLadi = breakdown.reduce((sum, h) => sum + h.ladiQty, 0);
    const totalItemsAmount = breakdown.reduce((sum, h) => sum + h.itemsAmount, 0);
    const totalAmount = totalLadi * rate + totalItemsAmount;

    const settlements = await db.getAll('eodSettlements');
    const existing = settlements.find((s) => s.date === date) || null;

    res.json({
      date,
      ratePerLadi: rate,
      totalLadi,
      totalAmount,
      hotelCount: breakdown.length,
      breakdown,
      settlement: existing,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/eod/history', async (_req, res) => {
  try {
    const list = await db.getAll('eodSettlements');
    list.sort((a, b) => b.date.localeCompare(a.date));
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/eod/settle', async (req, res) => {
  try {
    const {
      date = getTodayStr(),
      ratePerLadi,
      paymentMethod = 'upi',
      cashReceived = 0,
      notes = '',
      markOrdersPaid = true,
    } = req.body;
    const settings = await db.getSettings();
    const rate = Math.max(1, Number(ratePerLadi) || Number(settings.defaultLadiRate) || 14);
    const allOrders = await db.getAll('hotelOrders');
    const dayOrders = allOrders.filter((o) => o.deliveryDate === date && o.status !== 'rejected');

    const totalLadi = dayOrders.reduce((s, o) => s + (Number(o.ladiQty) || 0), 0);
    const totalItemsAmount = dayOrders.reduce((s, o) => s + (Number(o.itemsAmount) || 0), 0);
    const totalAmount = totalLadi * rate + totalItemsAmount;
    const hotelSet = new Set(dayOrders.map((o) => o.hotelId));

    const id = `EOD-${date}`;
    const record = {
      id,
      date,
      totalLadi,
      ratePerLadi: rate,
      totalAmount,
      hotelCount: hotelSet.size,
      paymentMethod,
      cashReceived: paymentMethod === 'cash' ? Number(cashReceived) || totalAmount : 0,
      status: 'settled',
      notes: String(notes || '').trim(),
      settledAt: new Date().toISOString(),
    };

    const existing = await db.getById('eodSettlements', id);
    if (existing) {
      await db.update('eodSettlements', id, record);
    } else {
      await db.insert('eodSettlements', record);
    }

    if (markOrdersPaid) {
      for (const o of dayOrders) {
        const ladiAmt = (Number(o.ladiQty) || 0) * rate;
        const extraAmt = Number(o.itemsAmount) || 0;
        await db.update('hotelOrders', o.id, {
          paymentStatus: 'paid',
          paymentMethod,
          ratePerLadi: rate,
          ladiAmount: ladiAmt,
          totalAmount: ladiAmt + extraAmt,
        });
      }
    }

    await pushNotification({
      type: 'eod_settled',
      title: `EOD Settled (${paymentMethod.toUpperCase()})`,
      message: `${date}: ${totalLadi} ladi × ₹${rate} = ₹${totalAmount} settled via ${paymentMethod.toUpperCase()}.`,
    });

    broadcastEvent('data_changed', { entity: 'eod' });
    res.json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// Bakery Products Catalog (Permanent Save)
// ==========================================
app.get('/api/products', async (_req, res) => {
  try {
    const products = await db.getAll('products');
    products.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/products', async (req, res) => {
  try {
    const {
      name,
      marathiName = '',
      category = 'Bakery',
      rate,
      unit = 'pack',
      color = '#C96F1C',
    } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'Item name is required' });
    const parsedRate = Number(rate);
    if (!Number.isFinite(parsedRate) || parsedRate < 0) {
      return res.status(400).json({ error: 'Valid item rate is required' });
    }
    const product = {
      id: `prd-${Date.now()}`,
      name: name.trim(),
      marathiName: marathiName.trim(),
      category: category.trim() || 'Bakery',
      rate: parsedRate,
      unit: unit.trim() || 'pack',
      color,
      createdAt: new Date().toISOString(),
    };
    await db.insert('products', product);
    broadcastEvent('data_changed', { entity: 'products' });
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const { name, marathiName, category, rate, unit, color } = req.body;
    const patch = {};
    if (name !== undefined) patch.name = String(name).trim();
    if (marathiName !== undefined) patch.marathiName = String(marathiName).trim();
    if (category !== undefined) patch.category = String(category).trim();
    if (rate !== undefined) patch.rate = Math.max(0, Number(rate) || 0);
    if (unit !== undefined) patch.unit = String(unit).trim();
    if (color !== undefined) patch.color = color;
    const updated = await db.update('products', req.params.id, patch);
    if (!updated) return res.status(404).json({ error: 'Product not found' });
    broadcastEvent('data_changed', { entity: 'products' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    const ok = await db.remove('products', req.params.id);
    if (!ok) return res.status(404).json({ error: 'Product not found' });
    broadcastEvent('data_changed', { entity: 'products' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// Customer Bills (Retail POS)
// ==========================================
app.get('/api/bills', async (req, res) => {
  try {
    let bills = await db.getAll('customerBills');
    const { date } = req.query;
    if (date) bills = bills.filter((b) => (b.createdAt || '').slice(0, 10) === date);
    bills.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(bills);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bills', async (req, res) => {
  try {
    const {
      customerName = 'Walk-in Customer',
      customerPhone = '',
      items = [],
      paymentMethod = 'cash',
      cashReceived = 0,
    } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Bill must contain at least one item' });
    }
    const cleanItems = items.map((it) => {
      const rate = Math.max(0, Number(it.rate) || 0);
      const qty = Math.max(0, Number(it.qty) || 0);
      return {
        productId: it.productId || '',
        name: String(it.name || 'Item'),
        rate,
        qty,
        subtotal: Number((rate * qty).toFixed(2)),
      };
    });
    const totalAmount = Number(cleanItems.reduce((s, it) => s + it.subtotal, 0).toFixed(2));
    const cash = paymentMethod === 'cash' ? Math.max(0, Number(cashReceived) || totalAmount) : 0;
    const changeGiven = paymentMethod === 'cash' ? Math.max(0, Number((cash - totalAmount).toFixed(2))) : 0;

    const bill = {
      id: `BILL-${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`,
      customerName: String(customerName || 'Walk-in Customer').trim(),
      customerPhone: String(customerPhone || '').trim(),
      items: cleanItems,
      totalAmount,
      paymentMethod,
      cashReceived: cash,
      changeGiven,
      status: 'paid',
      createdAt: new Date().toISOString(),
    };

    await db.insert('customerBills', bill);
    broadcastEvent('data_changed', { entity: 'bills' });
    res.status(201).json(bill);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// Notifications
// ==========================================
app.get('/api/notifications', async (_req, res) => {
  try {
    const notifications = await db.getAll('notifications');
    notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(notifications.slice(0, 100));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notifications/read-all', async (_req, res) => {
  try {
    await db.markAllNotificationsRead();
    broadcastEvent('notifications_read', { ok: true });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/notifications/:id/read', async (req, res) => {
  try {
    const updated = await db.update('notifications', req.params.id, { read: true });
    res.json(updated || { ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// Database / MongoDB Management
// ==========================================
app.get('/api/db/status', async (_req, res) => {
  try {
    const status = await db.getStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/db/test-mongo', async (req, res) => {
  try {
    await db.testMongo(req.body.uri);
    res.json({ ok: true, message: 'MongoDB connection successful!' });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/db/connect-mongo', async (req, res) => {
  try {
    await db.connectMongo(req.body.uri, true);
    const status = await db.getStatus();
    broadcastEvent('data_changed', { entity: 'all' });
    res.json({ ok: true, status });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/db/use-local', async (_req, res) => {
  try {
    await db.switchToLocal();
    const status = await db.getStatus();
    broadcastEvent('data_changed', { entity: 'all' });
    res.json({ ok: true, status });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/db/sync-to-mongo', async (_req, res) => {
  try {
    const synced = await db.syncLocalToMongo();
    res.json({ ok: true, synced });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/db/sync-to-local', async (_req, res) => {
  try {
    const synced = await db.syncMongoToLocal();
    res.json({ ok: true, synced });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// ==========================================
// Serve Built Frontend (Production Single-Server)
// ==========================================
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Start server on all interfaces (0.0.0.0) so multiple phones can access it!
db.init().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    const ips = getLanIps();
    console.log(`New Shree Ganesha Bakery Server running on http://0.0.0.0:${PORT} (DB mode: ${db.mode})`);
    console.log(`  Owner Dashboard (Local): http://localhost:${PORT}`);
    for (const ip of ips) {
      console.log(`  Owner Dashboard (Phone/WiFi): http://${ip}:${PORT}`);
      console.log(`  Hotel Order Site (Phone/WiFi): http://${ip}:${PORT}/hotel`);
    }
  });
});
