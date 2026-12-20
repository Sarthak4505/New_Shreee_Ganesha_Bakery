import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Croissant,
  Languages,
  Minus,
  Package,
  Plus,
  QrCode,
  Send,
  ShoppingBag,
  Store,
  XCircle,
  Cookie,
} from 'lucide-react';
import { api } from '../api';
import { buildDeliveryVerifyUrl, formatDateTime, formatINR, getTodayDate } from '../utils/qr';
import { playChime } from '../utils/sound';
import QrCodeDisplay from './QrCodeDisplay';

const STATUS_STYLE = {
  pending: {
    labelEn: 'Waiting for Bakery Acceptance',
    labelMr: 'बेकरी मंजुरीची वाट पाहत आहे',
    cls: 'bg-amber-100 text-amber-800 border-amber-300',
    icon: Clock,
  },
  accepted: {
    labelEn: 'Accepted by Bakery ✓',
    labelMr: 'ऑर्डर स्वीकारली गेली ✓',
    cls: 'bg-sky-100 text-sky-800 border-sky-300',
    icon: CheckCircle2,
  },
  delivered: {
    labelEn: 'Delivered — Tap to Confirm!',
    labelMr: 'डिलिव्हरी पोहोचली — कन्फर्म करा!',
    cls: 'bg-purple-100 text-purple-800 border-purple-300',
    icon: QrCode,
  },
  verified: {
    labelEn: 'Delivery Confirmed ✓',
    labelMr: 'डिलिव्हरी पूर्ण झाली ✓',
    cls: 'bg-sage-100 text-sage-700 border-sage-600/30',
    icon: CheckCircle2,
  },
  rejected: {
    labelEn: 'Rejected',
    labelMr: 'नाकारली',
    cls: 'bg-red-100 text-red-700 border-red-300',
    icon: XCircle,
  },
};

export default function HotelPortalSite() {
  const [lang, setLang] = useState(() => localStorage.getItem('hotel_lang') || 'mr');
  const [tab, setTab] = useState('order'); // 'order' | 'track'

  const [settings, setSettings] = useState({
    bakeryName: 'New Shree Ganesha Bakery',
    bakeryMarathiName: 'न्यू श्री गणेश बेकरी',
    defaultLadiRate: 14,
  });
  const [hotels, setHotels] = useState([]);
  const [products, setProducts] = useState([]);
  const [networkInfo, setNetworkInfo] = useState(null);

  // Remember hotel identity on this phone so next day is 1-tap ordering!
  const [hotelName, setHotelName] = useState(() => localStorage.getItem('hotel_portal_name') || '');
  const [phone, setPhone] = useState(() => localStorage.getItem('hotel_portal_phone') || '');
  const [ladiQty, setLadiQty] = useState(0);
  const [itemQtys, setItemQtys] = useState({}); // { productId: qty }
  const [deliveryDate, setDeliveryDate] = useState(getTodayDate());
  const [deliverySlot, setDeliverySlot] = useState('Morning (6:00 AM)');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState('');

  const [myOrders, setMyOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [activeQrOrder, setActiveQrOrder] = useState(null);

  const isMr = lang === 'mr';
  const rate = Number(settings.defaultLadiRate) || 14;

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }, []);

  const loadCatalog = useCallback(async () => {
    try {
      const [s, h, p, net] = await Promise.all([
        api.getSettings(),
        api.getHotels(),
        api.getProducts(),
        fetch('/api/network-info').then((r) => r.json()).catch(() => null),
      ]);
      setSettings(s);
      setHotels(h);
      setProducts(p);
      if (net) setNetworkInfo(net);
    } catch {
      // ignore initial error
    }
  }, []);

  const loadMyOrders = useCallback(async (nameOverride) => {
    const targetName = (nameOverride ?? hotelName).trim();
    if (!targetName) {
      setMyOrders([]);
      return;
    }
    setLoadingOrders(true);
    try {
      const res = await fetch(
        `/api/hotel-portal/orders?hotelName=${encodeURIComponent(targetName)}`
      ).then((r) => r.json());
      setMyOrders(Array.isArray(res) ? res : []);
    } catch {
      // ignore
    } finally {
      setLoadingOrders(false);
    }
  }, [hotelName]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (hotelName.trim()) {
      loadMyOrders(hotelName);
    }
  }, [hotelName, loadMyOrders]);

  // Live updates via SSE so hotel owner sees Acceptance / QR immediately on their phone!
  useEffect(() => {
    const es = new EventSource('/api/events');
    es.addEventListener('order_updated', (ev) => {
      try {
        const updated = JSON.parse(ev.data);
        const currentName = (localStorage.getItem('hotel_portal_name') || '').trim().toLowerCase();
        if (currentName && (updated.hotelName || '').toLowerCase() === currentName) {
          loadMyOrders(updated.hotelName);
          if (updated.status === 'accepted') {
            playChime('verify');
            showToast(isMr ? 'तुमची ऑर्डर बेकरीने स्वीकारली! ✓' : 'Your order was accepted by the bakery! ✓');
          } else if (updated.status === 'delivered') {
            playChime('verify');
            showToast(isMr ? 'डिलिव्हरी तयार आहे! कृपया कन्फर्म करा.' : 'Delivery QR ready! Tap to confirm receipt.');
          }
        }
      } catch {
        // ignore
      }
    });
    es.addEventListener('order_verified', () => loadMyOrders());
    es.addEventListener('data_changed', () => {
      loadCatalog();
      loadMyOrders();
    });
    es.addEventListener('settings_updated', (ev) => {
      try {
        setSettings(JSON.parse(ev.data));
      } catch {
        loadCatalog();
      }
    });
    return () => es.close();
  }, [loadCatalog, loadMyOrders, isMr, showToast]);

  const extraItemsList = useMemo(() => {
    return products
      .map((p) => {
        const q = Number(itemQtys[p.id]) || 0;
        return {
          productId: p.id,
          name: p.name,
          rate: Number(p.rate) || 0,
          qty: q,
          subtotal: q * (Number(p.rate) || 0),
        };
      })
      .filter((it) => it.qty > 0);
  }, [products, itemQtys]);

  const ladiAmount = (Number(ladiQty) || 0) * rate;
  const itemsAmount = extraItemsList.reduce((s, it) => s + it.subtotal, 0);
  const grandTotal = ladiAmount + itemsAmount;

  const setItemQty = (id, nextQty) => {
    setItemQtys((prev) => ({ ...prev, [id]: Math.max(0, Number(nextQty) || 0) }));
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    const cleanName = hotelName.trim();
    if (!cleanName) {
      showToast(isMr ? 'कृपया तुमचे हॉटेलचे नाव टाका.' : 'Please enter your hotel name.');
      return;
    }
    if ((Number(ladiQty) || 0) === 0 && extraItemsList.length === 0) {
      showToast(
        isMr
          ? 'कृपया किमान लादी किंवा एखादी बेकरी वस्तू निवडा.'
          : 'Please select at least 1 ladi or a bakery item.'
      );
      return;
    }

    setSubmitting(true);
    try {
      localStorage.setItem('hotel_portal_name', cleanName);
      if (phone.trim()) localStorage.setItem('hotel_portal_phone', phone.trim());

      const order = await api.createOrder({
        hotelName: cleanName,
        phone: phone.trim(),
        ladiQty: Number(ladiQty) || 0,
        extraItems: extraItemsList,
        deliveryDate,
        deliverySlot,
        notes: notes.trim(),
        ratePerLadi: rate,
        source: 'hotel_portal',
      });

      setLadiQty(0);
      setItemQtys({});
      setNotes('');
      await loadMyOrders(cleanName);
      setTab('track');
      playChime('order');
      showToast(
        isMr
          ? `ऑर्डर ${order.id} पाठवली गेली! बेकरीच्या मंजुरीची वाट पहा.`
          : `Order ${order.id} sent to bakery! Waiting for acceptance.`
      );
    } catch (err) {
      showToast(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelivery = async (order) => {
    try {
      await api.verifyOrder(order.id);
      setActiveQrOrder(null);
      await loadMyOrders(hotelName);
      playChime('verify');
      showToast(
        isMr
          ? 'डिलिव्हरी कन्फर्म झाली! बेकरी मालकाला सूचना गेली.'
          : 'Delivery confirmed! Bakery owner has been notified.'
      );
    } catch (err) {
      showToast(err.message);
    }
  };

  const toggleLang = () => {
    const next = lang === 'mr' ? 'en' : 'mr';
    setLang(next);
    localStorage.setItem('hotel_lang', next);
  };

  return (
    <div className="min-h-screen bg-cream-50 pb-28">
      {/* Compact Branded Mobile Header */}
      <header className="sticky top-0 z-30 bg-espresso-900 text-cream-50 shadow-md">
        <div className="max-w-xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-crust-400 to-crust-600 text-espresso-900 flex items-center justify-center shrink-0">
              <Croissant className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-base sm:text-lg text-white truncate">
                {isMr ? settings.bakeryMarathiName || 'न्यू श्री गणेश बेकरी' : settings.bakeryName}
              </h1>
              <p className="text-[11px] text-cream-200/75 truncate">
                {isMr ? 'हॉटेल ऑर्डर पोर्टल' : 'Hotel Order Portal'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white shrink-0"
          >
            <Languages className="w-3.5 h-3.5" />
            {isMr ? 'EN' : 'मराठी'}
          </button>
        </div>

        {/* Clean 2-Tab Navigation */}
        <div className="max-w-xl mx-auto px-4 pb-3 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('order')}
            className={`flex-1 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition ${
              tab === 'order' ? 'bg-crust-500 text-white shadow' : 'bg-white/10 text-cream-200'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            {isMr ? 'ऑर्डर द्या' : 'Place Order'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('track');
              loadMyOrders();
            }}
            className={`flex-1 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition ${
              tab === 'track' ? 'bg-crust-500 text-white shadow' : 'bg-white/10 text-cream-200'
            }`}
          >
            <Clock className="w-4 h-4" />
            {isMr ? `माझ्या ऑर्डर (${myOrders.length})` : `My Orders (${myOrders.length})`}
          </button>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-5 space-y-4">
        {/* TAB 1: Place Order */}
        {tab === 'order' && (
          <form onSubmit={handleSubmitOrder} className="space-y-4">
            {/* Hotel Identity Card */}
            <div className="card-bakery p-4 space-y-3">
              <div className="flex items-center gap-2 text-espresso-900 font-bold text-sm">
                <Store className="w-4 h-4 text-crust-500" />
                {isMr ? 'तुमच्या हॉटेलची माहिती' : 'Your Hotel Details'}
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-espresso-700 mb-1">
                  {isMr ? 'हॉटेलचे नाव *' : 'Hotel Name *'}
                </label>
                <input
                  list="registered-hotels"
                  type="text"
                  required
                  className="input-bakery font-semibold"
                  placeholder={isMr ? 'उदा. हॉटेल साई पॅलेस' : 'e.g. Hotel Sai Palace'}
                  value={hotelName}
                  onChange={(e) => setHotelName(e.target.value)}
                />
                <datalist id="registered-hotels">
                  {hotels.map((h) => (
                    <option key={h.id} value={h.name} />
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-espresso-700 mb-1">
                    {isMr ? 'मोबाईल नंबर' : 'Phone (optional)'}
                  </label>
                  <input
                    type="tel"
                    className="input-bakery py-2 text-xs"
                    placeholder="98XXXXXXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-espresso-700 mb-1">
                    {isMr ? 'तारीख' : 'Delivery Date'}
                  </label>
                  <input
                    type="date"
                    className="input-bakery py-2 text-xs"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-espresso-700 mb-1">
                  {isMr ? 'डिलिव्हरी वेळ' : 'Delivery Slot'}
                </label>
                <select
                  className="input-bakery py-2 text-xs"
                  value={deliverySlot}
                  onChange={(e) => setDeliverySlot(e.target.value)}
                >
                  <option>Morning (5:30 AM)</option>
                  <option>Morning (6:00 AM)</option>
                  <option>Morning (7:00 AM)</option>
                  <option>Afternoon (12:30 PM)</option>
                  <option>Evening (4:30 PM)</option>
                  <option>Evening (5:30 PM)</option>
                </select>
              </div>
            </div>

            {/* Ladi Pav Selector */}
            <div className="card-bakery p-4 border-2 border-crust-400/50 bg-gradient-to-br from-cream-100 to-white">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-crust-500 text-white flex items-center justify-center shrink-0">
                    <Package className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-lg text-espresso-900">
                      {isMr ? 'लादी पाव (Ladi Pav)' : 'Ladi Pav'}
                    </h2>
                    <p className="text-xs font-semibold text-crust-600">
                      ₹{rate} / {isMr ? 'लादी' : 'ladi'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLadiQty((q) => Math.max(0, Number(q) - 5))}
                    className="w-9 h-9 rounded-xl bg-cream-200 hover:bg-cream-300 flex items-center justify-center font-bold"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    className="w-16 text-center rounded-xl border-2 border-crust-400 bg-white py-2 font-bold text-lg text-espresso-900"
                    value={ladiQty}
                    onChange={(e) => setLadiQty(Math.max(0, Number(e.target.value) || 0))}
                  />
                  <button
                    type="button"
                    onClick={() => setLadiQty((q) => Number(q) + 5)}
                    className="w-9 h-9 rounded-xl bg-crust-500 hover:bg-crust-600 text-white flex items-center justify-center font-bold"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {[10, 20, 30, 40, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setLadiQty(preset)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                      Number(ladiQty) === preset
                        ? 'bg-crust-500 text-white border-crust-500'
                        : 'bg-white text-espresso-800 border-cream-300'
                    }`}
                  >
                    {preset} {isMr ? 'लादी' : 'ladi'}
                  </button>
                ))}
              </div>
              {ladiQty > 0 && (
                <p className="text-right text-xs font-bold text-crust-700 mt-2">
                  {ladiQty} × ₹{rate} = {formatINR(ladiAmount)}
                </p>
              )}
            </div>

            {/* Other Bakery Items */}
            <div className="card-bakery p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-espresso-900 flex items-center gap-2">
                  <Cookie className="w-4 h-4 text-crust-500" />
                  {isMr ? 'इतर बेकरी वस्तू (ऐच्छिक)' : 'Other Bakery Items (optional)'}
                </h2>
                <span className="text-xs text-espresso-700/60">{products.length} items</span>
              </div>

              <div className="divide-y divide-cream-100">
                {products.map((p) => {
                  const qty = Number(itemQtys[p.id]) || 0;
                  return (
                    <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-espresso-900 truncate">
                          {isMr && p.marathiName ? p.marathiName : p.name}
                        </p>
                        <p className="text-[11px] text-espresso-700/65">
                          ₹{p.rate} · {p.unit}
                          {isMr && p.marathiName ? ` · ${p.name}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {qty > 0 && (
                          <button
                            type="button"
                            onClick={() => setItemQty(p.id, qty - 1)}
                            className="w-8 h-8 rounded-lg bg-cream-200 flex items-center justify-center"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {qty > 0 && <span className="w-6 text-center font-bold text-sm">{qty}</span>}
                        <button
                          type="button"
                          onClick={() => setItemQty(p.id, qty + 1)}
                          className={`h-8 rounded-lg flex items-center justify-center font-bold text-xs transition ${
                            qty > 0
                              ? 'w-8 bg-crust-500 text-white'
                              : 'px-3 bg-cream-100 hover:bg-crust-500 hover:text-white text-crust-700 border border-cream-300'
                          }`}
                        >
                          {qty > 0 ? <Plus className="w-3.5 h-3.5" /> : isMr ? '+ जोडा' : '+ Add'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Notes */}
            <div className="card-bakery p-4">
              <label className="block text-[11px] font-semibold text-espresso-700 mb-1">
                {isMr ? 'काही सूचना / टीप (ऐच्छिक)' : 'Special Note (optional)'}
              </label>
              <input
                type="text"
                className="input-bakery py-2 text-sm"
                placeholder={isMr ? 'उदा. ताजी गरम लादी पाठवा...' : 'e.g. Send warm fresh ladi...'}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {/* Sticky Bottom Submit Bar */}
            <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-cream-300 shadow-[0_-4px_20px_rgba(38,21,14,0.08)]">
              <div className="max-w-xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] text-espresso-700/70">
                    {isMr ? 'एकूण रक्कम' : 'Order Total'}
                  </p>
                  <p className="text-xl font-bold text-espresso-900">{formatINR(grandTotal)}</p>
                </div>
                <button
                  type="submit"
                  disabled={submitting || grandTotal <= 0}
                  className="btn-primary py-3 px-6 text-sm"
                >
                  <Send className="w-4 h-4" />
                  {submitting
                    ? isMr
                      ? 'पाठवत आहे...'
                      : 'Sending...'
                    : isMr
                    ? 'ऑर्डर पाठवा'
                    : 'Place Order'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: Live Order Status Tracker */}
        {tab === 'track' && (
          <div className="space-y-3">
            {!hotelName.trim() ? (
              <div className="card-bakery p-8 text-center text-sm text-espresso-700/70">
                {isMr
                  ? 'तुमच्या ऑर्डर पाहण्यासाठी आधी तुमचे हॉटेलचे नाव टाकून ऑर्डर द्या.'
                  : 'Enter your hotel name on the Place Order tab to track your orders.'}
              </div>
            ) : loadingOrders && myOrders.length === 0 ? (
              <div className="card-bakery p-8 text-center text-sm text-espresso-700/70">
                Loading...
              </div>
            ) : myOrders.length === 0 ? (
              <div className="card-bakery p-8 text-center text-sm text-espresso-700/70">
                {isMr
                  ? `${hotelName} साठी अजून ऑर्डर नाहीत.`
                  : `No orders yet for ${hotelName}.`}
              </div>
            ) : (
              myOrders.map((o) => {
                const st = STATUS_STYLE[o.status] || STATUS_STYLE.pending;
                const Icon = st.icon;
                return (
                  <div key={o.id} className="card-bakery p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[11px] text-espresso-700/60">
                          {o.id} · {o.deliveryDate} · {o.deliverySlot}
                        </p>
                        <p className="font-bold text-espresso-900 mt-0.5">
                          {o.ladiQty > 0 ? `${o.ladiQty} ${isMr ? 'लादी' : 'ladi'}` : ''}
                          {o.ladiQty > 0 && o.extraItems?.length ? ' + ' : ''}
                          {o.extraItems?.map((it) => `${it.qty}× ${it.name}`).join(', ')}
                        </p>
                      </div>
                      <p className="font-bold text-crust-600 text-base shrink-0">
                        {formatINR(o.totalAmount)}
                      </p>
                    </div>

                    <div
                      className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${st.cls}`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{isMr ? st.labelMr : st.labelEn}</span>
                    </div>

                    {o.status === 'delivered' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelivery(o)}
                          className="btn-success flex-1 py-2.5 text-xs"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {isMr ? 'डिलिव्हरी मिळाली (Confirm)' : 'Confirm Delivery Received'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveQrOrder(o)}
                          className="btn-secondary py-2.5 px-3 text-xs"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <p className="text-[11px] text-espresso-700/50">
                      {isMr ? 'ऑर्डर वेळ:' : 'Ordered:'} {formatDateTime(o.createdAt)}
                      {o.verifiedAt ? ` · ✓ ${formatDateTime(o.verifiedAt)}` : ''}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        )}
      </main>

      {/* Delivery QR Modal */}
      {activeQrOrder && (
        <div className="fixed inset-0 z-50 bg-espresso-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="font-display text-lg font-bold">{activeQrOrder.hotelName}</h3>
            <QrCodeDisplay
              value={buildDeliveryVerifyUrl(activeQrOrder.qrToken, networkInfo?.ownerUrl)}
              size={200}
              label={`Token: ${activeQrOrder.qrToken}`}
            />
            <button
              type="button"
              onClick={() => handleConfirmDelivery(activeQrOrder)}
              className="btn-success w-full"
            >
              <CheckCircle2 className="w-4 h-4" />{' '}
              {isMr ? 'डिलिव्हरी कन्फर्म करा' : 'Confirm Delivery'}
            </button>
            <button
              type="button"
              onClick={() => setActiveQrOrder(null)}
              className="btn-secondary w-full"
            >
              {isMr ? 'बंद करा' : 'Close'}
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[92%] bg-espresso-900 text-cream-50 text-xs font-semibold px-4 py-3 rounded-2xl shadow-xl text-center">
          {toast}
        </div>
      )}
    </div>
  );
}
