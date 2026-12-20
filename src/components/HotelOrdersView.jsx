import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Plus,
  QrCode,
  ScanLine,
  Store,
  X,
  Banknote,
  Smartphone,
  Clock,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import { buildDeliveryVerifyUrl, formatDateTime, formatINR, getTodayDate } from '../utils/qr';
import QrCodeDisplay from './QrCodeDisplay';
import QrScannerPanel from './QrScannerModal';

const STATUS_BADGE = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  accepted: 'bg-sky-100 text-sky-800 border-sky-200',
  delivered: 'bg-purple-100 text-purple-800 border-purple-200',
  verified: 'bg-sage-100 text-sage-700 border-sage-600/25',
  rejected: 'bg-red-100 text-red-700 border-red-200',
};

export default function HotelOrdersView({
  t,
  hotels,
  orders,
  settings,
  networkInfo,
  initialSubTab = 'owner',
  onRefresh,
  onToast,
}) {
  const [subTab, setSubTab] = useState(initialSubTab);
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState(getTodayDate());
  const [qrOrder, setQrOrder] = useState(null);

  // Hotel order form state
  const [hotelId, setHotelId] = useState('');
  const [newHotelName, setNewHotelName] = useState('');
  const [ladiQty, setLadiQty] = useState(25);
  const [deliveryDate, setDeliveryDate] = useState(getTodayDate());
  const [deliverySlot, setDeliverySlot] = useState('Morning (6:00 AM)');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const rate = Number(settings.defaultLadiRate) || 14;

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (dateFilter && o.deliveryDate !== dateFilter) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      return true;
    });
  }, [orders, dateFilter, statusFilter]);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (!hotelId && !newHotelName.trim()) {
      onToast('Please select a hotel or type a new hotel name.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const order = await api.createOrder({
        hotelId: newHotelName.trim() ? '' : hotelId,
        hotelName: newHotelName.trim(),
        ladiQty: Number(ladiQty),
        deliveryDate,
        deliverySlot,
        notes,
        ratePerLadi: rate,
      });
      onToast(`Order ${order.id} submitted for ${order.hotelName} (${order.ladiQty} ladi)!`);
      setNewHotelName('');
      setNotes('');
      setDateFilter(deliveryDate);
      await onRefresh();
      setSubTab('owner');
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (order, nextStatus, extra = {}) => {
    try {
      const updated = await api.updateOrderStatus(order.id, { status: nextStatus, ...extra });
      await onRefresh();
      if (nextStatus === 'delivered') {
        setQrOrder(updated);
        onToast(`Delivery QR generated for ${order.hotelName}. Ready to scan!`);
      } else if (nextStatus === 'accepted') {
        onToast(`Accepted ${order.hotelName}'s order.`);
      } else if (nextStatus === 'rejected') {
        onToast(`Rejected ${order.hotelName}'s order.`);
      }
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handlePayment = async (order, method) => {
    try {
      await api.updateOrderStatus(order.id, { paymentStatus: 'paid', paymentMethod: method });
      await onRefresh();
      onToast(`Marked ${order.hotelName} order as paid via ${method.toUpperCase()}.`);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handleInstantVerify = async (order) => {
    try {
      await api.verifyOrder(order.id);
      await onRefresh();
      setQrOrder(null);
      onToast(`QR Verified! Owner notified for ${order.hotelName}.`);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handleDeleteOrder = async (order) => {
    try {
      await api.deleteOrder(order.id);
      await onRefresh();
      onToast(`Deleted order ${order.id}.`);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
            {t.orders.title}
          </h1>
          <p className="text-sm text-espresso-700/75 mt-1">{t.orders.subtitle}</p>
        </div>
        <div className="flex gap-1.5 p-1 bg-cream-200/70 rounded-xl border border-cream-300 w-fit">
          {[
            { id: 'owner', label: t.orders.ownerTab, icon: ClipboardList },
            { id: 'portal', label: t.orders.portalTab, icon: Plus },
            { id: 'scanner', label: t.orders.scannerTab, icon: ScanLine },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                  subTab === tab.id ? 'bg-white text-crust-600 shadow-sm' : 'text-espresso-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-tab 1: Owner Orders List */}
      {subTab === 'owner' && (
        <div className="space-y-4">
          <div className="card-bakery p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {['all', 'pending', 'accepted', 'delivered', 'verified', 'rejected'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    statusFilter === st
                      ? 'bg-crust-500 text-white'
                      : 'bg-cream-100 text-espresso-700 hover:bg-cream-200'
                  }`}
                >
                  {t.orders.status[st]}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                className="input-bakery py-1.5 text-xs w-auto"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  All Dates
                </button>
              )}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="card-bakery p-12 text-center text-espresso-700/60">
              <Store className="w-10 h-10 mx-auto mb-2 opacity-40" />
              <p className="font-semibold">{t.common.noData}</p>
              <button
                type="button"
                onClick={() => setSubTab('portal')}
                className="btn-primary mt-4 text-xs"
              >
                <Plus className="w-4 h-4" /> Place a Hotel Order
              </button>
            </div>
          ) : (
            <div className="grid gap-3">
              {filteredOrders.map((o) => (
                <div
                  key={o.id}
                  className="card-bakery p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-crust-400/50 transition"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-cream-200 text-crust-600 flex items-center justify-center shrink-0 font-bold text-sm">
                      {o.ladiQty}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-espresso-900">{o.hotelName}</h3>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                            STATUS_BADGE[o.status] || 'bg-cream-100'
                          }`}
                        >
                          {t.orders.status[o.status] || o.status}
                        </span>
                        {o.paymentStatus === 'paid' && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Paid ({(o.paymentMethod || '').toUpperCase()})
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-espresso-700/80 mt-0.5">
                        {o.ladiQty > 0 && (
                          <>
                            <strong>{o.ladiQty} ladi</strong> × ₹{o.ratePerLadi}
                          </>
                        )}
                        {o.ladiQty > 0 && o.extraItems?.length > 0 && ' + '}
                        {o.extraItems?.length > 0 && (
                          <strong className="text-espresso-900">
                            {o.extraItems.map((it) => `${it.qty}× ${it.name}`).join(', ')}
                          </strong>
                        )}
                        {' = '}
                        <strong className="text-crust-600">{formatINR(o.totalAmount)}</strong> ·{' '}
                        {o.deliveryDate} · {o.deliverySlot}
                      </p>
                      {o.source === 'hotel_portal' && (
                        <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-800">
                          Ordered via /hotel Website
                        </span>
                      )}
                      <p className="text-[11px] text-espresso-700/55 mt-0.5 flex flex-wrap items-center gap-2">
                        <span className="font-mono">{o.id}</span>
                        <span>QR: {o.qrToken}</span>
                        {o.verifiedAt && (
                          <span className="text-sage-700 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Scanned {formatDateTime(o.verifiedAt)}
                          </span>
                        )}
                        {!o.verifiedAt && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Ordered {formatDateTime(o.createdAt)}
                          </span>
                        )}
                      </p>
                      {o.notes && (
                        <p className="text-xs italic text-espresso-700/70 mt-1">“{o.notes}”</p>
                      )}
                    </div>
                  </div>

                  {/* Workflow Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {o.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(o, 'accepted')}
                          className="btn-success py-2 px-3.5 text-xs"
                        >
                          <Check className="w-4 h-4" /> {t.orders.accept}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(o, 'rejected')}
                          className="btn-secondary py-2 px-3 text-xs text-red-700 hover:bg-red-50"
                        >
                          <X className="w-4 h-4" /> {t.orders.reject}
                        </button>
                      </>
                    )}

                    {o.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(o, 'delivered')}
                        className="btn-primary py-2 px-3.5 text-xs"
                      >
                        <QrCode className="w-4 h-4" /> {t.orders.completeQr}
                      </button>
                    )}

                    {(o.status === 'delivered' || o.status === 'verified') && (
                      <button
                        type="button"
                        onClick={() => setQrOrder(o)}
                        className="btn-secondary py-2 px-3 text-xs"
                      >
                        <QrCode className="w-4 h-4 text-crust-600" /> {t.orders.viewQr}
                      </button>
                    )}

                    {o.status === 'verified' && o.paymentStatus !== 'paid' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handlePayment(o, 'cash')}
                          className="btn-secondary py-2 px-2.5 text-xs"
                        >
                          <Banknote className="w-3.5 h-3.5 text-sage-600" /> {t.orders.markPaidCash}
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePayment(o, 'upi')}
                          className="btn-secondary py-2 px-2.5 text-xs"
                        >
                          <Smartphone className="w-3.5 h-3.5 text-crust-600" /> {t.orders.markPaidUpi}
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteOrder(o)}
                      title="Delete Order"
                      className="p-2 rounded-xl text-espresso-700/40 hover:text-red-600 hover:bg-red-50 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 2: Hotel Order Placement Form */}
      {subTab === 'portal' && (
        <div className="grid lg:grid-cols-3 gap-5">
          <form onSubmit={handlePlaceOrder} className="card-bakery p-6 lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-cream-200">
              <div className="p-2.5 rounded-xl bg-crust-500 text-white">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-espresso-900">
                  Hotel Ladi Order Portal
                </h2>
                <p className="text-xs text-espresso-700/70">
                  Hotels select their name and quantity — the order reaches the owner immediately.
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-espresso-800 mb-1.5">
                  {t.orders.hotelName}
                </label>
                <select
                  className="input-bakery"
                  value={hotelId}
                  onChange={(e) => {
                    setHotelId(e.target.value);
                    const found = hotels.find((h) => h.id === e.target.value);
                    if (found) {
                      setLadiQty(found.defaultLadi || 20);
                      setNewHotelName('');
                    }
                  }}
                >
                  <option value="">-- Select Registered Hotel --</option>
                  {hotels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.defaultLadi} ladi usual)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-espresso-800 mb-1.5">
                  {t.orders.orNewHotel}
                </label>
                <input
                  type="text"
                  className="input-bakery"
                  placeholder="e.g. Hotel New Maharashtra"
                  value={newHotelName}
                  onChange={(e) => {
                    setNewHotelName(e.target.value);
                    if (e.target.value) setHotelId('');
                  }}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-espresso-800 mb-1.5">
                  {t.orders.ladiQty}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  className="input-bakery font-bold text-lg"
                  value={ladiQty}
                  onChange={(e) => setLadiQty(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-espresso-800 mb-1.5">
                  {t.orders.deliveryDate}
                </label>
                <input
                  type="date"
                  required
                  className="input-bakery"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-espresso-800 mb-1.5">
                  {t.orders.deliverySlot}
                </label>
                <select
                  className="input-bakery"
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

            <div>
              <label className="block text-xs font-semibold text-espresso-800 mb-1.5">
                {t.orders.notes}
              </label>
              <input
                type="text"
                className="input-bakery"
                placeholder="e.g. Send warm fresh ladi, deliver at back gate"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-cream-200">
              <div>
                <p className="text-xs text-espresso-700/70">{t.orders.estimatedCost}</p>
                <p className="text-2xl font-bold text-crust-600">
                  {formatINR((Number(ladiQty) || 0) * rate)}
                  <span className="text-xs font-medium text-espresso-700/60 ml-2">
                    ({ladiQty || 0} × ₹{rate})
                  </span>
                </p>
              </div>
              <button type="submit" disabled={submitting} className="btn-primary py-3 px-6">
                <CheckCircle2 className="w-4 h-4" />
                {submitting ? 'Sending Order...' : t.orders.placeOrder}
              </button>
            </div>
          </form>

          <div className="card-bakery p-6 bg-cream-100/70 space-y-4">
            <h3 className="font-display font-bold text-lg text-espresso-900">How QR Delivery Works</h3>
            <ol className="space-y-3 text-sm text-espresso-800">
              {[
                'Hotel selects name & ladi quantity and submits the order here.',
                'Owner receives a live alert and clicks Accept.',
                'After baking & delivery, owner clicks Complete & Generate QR.',
                'Hotel scans the QR scanner — Owner gets an instant notification with chime!',
                'All ladi counts automatically appear in Day/Week/Month Graphs & End-of-Day Costing.',
              ].map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-crust-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="text-xs sm:text-sm leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* Sub-tab 3: Embedded QR Scanner */}
      {subTab === 'scanner' && (
        <QrScannerPanel
          inline
          orders={orders}
          onVerified={async () => {
            await onRefresh();
            onToast('Delivery verified & owner notified!');
          }}
        />
      )}

      {/* Delivery Verification QR Modal */}
      {qrOrder && (
        <div className="fixed inset-0 z-50 bg-espresso-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-cream-300 shadow-2xl max-w-md w-full p-6 text-center space-y-4 relative">
            <button
              type="button"
              onClick={() => setQrOrder(null)}
              className="absolute right-4 top-4 p-2 rounded-xl hover:bg-cream-200 text-espresso-700"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cream-200 text-crust-700 text-xs font-bold mb-2">
                <QrCode className="w-3.5 h-3.5" /> Delivery Verification Scanner
              </span>
              <h3 className="font-display text-xl font-bold text-espresso-900">{qrOrder.hotelName}</h3>
              <p className="text-xs text-espresso-700/70">
                {qrOrder.ladiQty} ladi × ₹{qrOrder.ratePerLadi} = {formatINR(qrOrder.totalAmount)} ·{' '}
                {qrOrder.deliveryDate}
              </p>
            </div>

            <QrCodeDisplay
              value={buildDeliveryVerifyUrl(qrOrder.qrToken, networkInfo?.ownerUrl)}
              size={220}
              label={`Token: ${qrOrder.qrToken}`}
              sublabel="Scan this QR code with a phone camera or the built-in scanner to notify the owner."
              downloadName={`delivery-qr-${qrOrder.id}.png`}
            />

            {qrOrder.status === 'verified' ? (
              <div className="p-3 rounded-xl bg-sage-50 border border-sage-600/30 text-sage-700 text-sm font-semibold flex items-center justify-center gap-2">
                <CheckCircle2 className="w-5 h-5" /> Verified at {formatDateTime(qrOrder.verifiedAt)}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleInstantVerify(qrOrder)}
                className="btn-success w-full py-3"
              >
                <CheckCircle2 className="w-4 h-4" /> Simulate Scan & Notify Owner Now
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
