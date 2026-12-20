import React, { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, QrCode, Smartphone, Printer } from 'lucide-react';
import { api } from '../api';
import { buildUpiUri, formatINR, getTodayDate } from '../utils/qr';
import QrCodeDisplay from './QrCodeDisplay';

export default function EodSettlementView({ t, settings, onRefresh, onToast }) {
  const [date, setDate] = useState(getTodayDate());
  const [rate, setRate] = useState(Number(settings.defaultLadiRate) || 14);
  const [eod, setEod] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cashReceived, setCashReceived] = useState('');
  const [notes, setNotes] = useState('');
  const [activeHotelQr, setActiveHotelQr] = useState(null);
  const [settling, setSettling] = useState(false);

  const loadEod = async (d = date, r = rate) => {
    setLoading(true);
    try {
      const res = await api.getEod(d, r);
      setEod(res);
      setCashReceived(String(res.totalAmount || ''));
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEod(date, rate);
  }, [date, rate]);

  const handleSettle = async (method) => {
    if (!eod || eod.totalLadi === 0) return;
    setSettling(true);
    try {
      await api.settleEod({
        date,
        ratePerLadi: Number(rate) || 14,
        paymentMethod: method,
        cashReceived: method === 'cash' ? Number(cashReceived) || eod.totalAmount : 0,
        notes,
        markOrdersPaid: true,
      });
      await loadEod(date, rate);
      await onRefresh();
      onToast(`End-of-day settled via ${method.toUpperCase()} for ${formatINR(eod.totalAmount)}!`);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSettling(false);
    }
  };

  const grandUpiUri = eod
    ? buildUpiUri({
        upiId: settings.upiId,
        payeeName: settings.bakeryName,
        amount: eod.totalAmount,
        note: `EOD ${eod.totalLadi} ladi x Rs${rate} (${date})`,
      })
    : '';

  const cashBalance = Math.max(0, (Number(cashReceived) || 0) - (eod?.totalAmount || 0));

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
            {t.eod.title}
          </h1>
          <p className="text-sm text-espresso-700/75 mt-1">{t.eod.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-espresso-700 mb-1">Date</label>
            <input
              type="date"
              className="input-bakery py-2 w-auto"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-espresso-700 mb-1">
              {t.eod.ratePerLadi}
            </label>
            <input
              type="number"
              min={1}
              className="input-bakery py-2 w-28 font-bold text-crust-600"
              value={rate}
              onChange={(e) => setRate(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary mt-5 no-print"
          >
            <Printer className="w-4 h-4" /> {t.common.print}
          </button>
        </div>
      </div>

      {/* Top Totals Strip */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="card-bakery p-5 bg-gradient-to-br from-cream-100 to-white">
          <p className="text-xs font-semibold text-espresso-700/70">{t.eod.grandTotalLadi}</p>
          <p className="text-3xl font-bold text-espresso-900 mt-1">{eod?.totalLadi ?? 0}</p>
          <p className="text-xs text-espresso-700/60 mt-1">
            Across {eod?.hotelCount ?? 0} hotels on {date}
          </p>
        </div>
        <div className="card-bakery p-5 bg-gradient-to-br from-cream-100 to-white">
          <p className="text-xs font-semibold text-espresso-700/70">{t.eod.ratePerLadi}</p>
          <p className="text-3xl font-bold text-crust-600 mt-1">₹{rate}</p>
          <p className="text-xs text-espresso-700/60 mt-1">
            Formula: {eod?.totalLadi ?? 0} × ₹{rate}
          </p>
        </div>
        <div className="card-bakery p-5 bg-gradient-to-br from-espresso-900 to-crust-700 text-white">
          <p className="text-xs font-semibold text-cream-200">{t.eod.grandTotalCost}</p>
          <p className="text-3xl font-bold mt-1">{formatINR(eod?.totalAmount ?? 0)}</p>
          <p className="text-xs text-cream-200/80 mt-1">
            {eod?.settlement ? `✓ Settled (${eod.settlement.paymentMethod.toUpperCase()})` : 'Ready to collect'}
          </p>
        </div>
      </div>

      {eod?.settlement && (
        <div className="p-4 rounded-2xl bg-sage-50 border border-sage-600/30 text-sage-700 flex items-center gap-3">
          <CheckCircle2 className="w-6 h-6 shrink-0" />
          <div className="text-sm">
            <p className="font-bold">
              {t.eod.alreadySettled} ({eod.settlement.paymentMethod.toUpperCase()})
            </p>
            <p className="text-xs opacity-80">
              {eod.settlement.totalLadi} ladi × ₹{eod.settlement.ratePerLadi} ={' '}
              {formatINR(eod.settlement.totalAmount)}
            </p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-5">
        {/* Per-Hotel Breakdown Table */}
        <div className="card-bakery p-5 lg:col-span-3 overflow-x-auto">
          <h2 className="font-display text-lg font-bold text-espresso-900 mb-4">
            Hotel-wise Ladi Breakdown ({date})
          </h2>
          {loading ? (
            <p className="py-8 text-center text-sm text-espresso-700/60">{t.common.loading}</p>
          ) : !eod?.breakdown?.length ? (
            <p className="py-8 text-center text-sm text-espresso-700/60">{t.common.noData}</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-cream-200 text-left text-xs text-espresso-700/70 uppercase">
                  <th className="py-2 pr-3">Hotel</th>
                  <th className="py-2 px-2 text-right">Ladi</th>
                  <th className="py-2 px-2 text-right">Cost</th>
                  <th className="py-2 px-2 text-center">Status</th>
                  <th className="py-2 pl-2 text-right no-print">QR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {eod.breakdown.map((h) => (
                  <tr key={h.hotelId} className="hover:bg-cream-50">
                    <td className="py-3 pr-3 font-semibold text-espresso-900">
                      {h.hotelName}
                      {h.itemsAmount > 0 && (
                        <span className="block text-[11px] font-normal text-espresso-700/65">
                          + Other items: {formatINR(h.itemsAmount)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-2 text-right font-bold">{h.ladiQty}</td>
                    <td className="py-3 px-2 text-right font-bold text-crust-600">
                      {formatINR(h.amount)}
                    </td>
                    <td className="py-3 px-2 text-center">
                      {h.paidCount === h.ordersCount ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sage-100 text-sage-700">
                          Paid
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          Due
                        </span>
                      )}
                    </td>
                    <td className="py-3 pl-2 text-right no-print">
                      <button
                        type="button"
                        onClick={() => setActiveHotelQr(h)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cream-100 hover:bg-cream-200 text-crust-700 text-xs font-semibold"
                      >
                        <QrCode className="w-3.5 h-3.5" /> Bill QR
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-cream-300 font-bold text-espresso-900">
                  <td className="py-3 pr-3">Grand Total</td>
                  <td className="py-3 px-2 text-right">{eod.totalLadi}</td>
                  <td className="py-3 px-2 text-right text-crust-600 text-base">
                    {formatINR(eod.totalAmount)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        {/* Auto-Generated UPI Scanner + Cash Option */}
        <div className="card-bakery p-5 sm:p-6 lg:col-span-2 space-y-5">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cream-200 text-crust-700 text-xs font-bold mb-2">
              <Smartphone className="w-3.5 h-3.5" /> {t.eod.autoQrTitle}
            </span>
            <p className="text-2xl font-bold text-espresso-900">
              {formatINR(activeHotelQr ? activeHotelQr.amount : eod?.totalAmount || 0)}
            </p>
            <p className="text-xs text-espresso-700/70">
              {activeHotelQr
                ? `${activeHotelQr.hotelName} (${activeHotelQr.ladiQty} ladi × ₹${rate})`
                : `All Hotels (${eod?.totalLadi || 0} ladi × ₹${rate})`}
            </p>
            {activeHotelQr && (
              <button
                type="button"
                onClick={() => setActiveHotelQr(null)}
                className="text-xs font-semibold text-crust-600 hover:underline mt-1"
              >
                Switch back to Full Day Total QR
              </button>
            )}
          </div>

          {eod && (activeHotelQr ? activeHotelQr.amount : eod.totalAmount) > 0 && (
            <QrCodeDisplay
              value={
                activeHotelQr
                  ? buildUpiUri({
                      upiId: settings.upiId,
                      payeeName: settings.bakeryName,
                      amount: activeHotelQr.amount,
                      note: `${activeHotelQr.hotelName} ${activeHotelQr.ladiQty} ladi (${date})`,
                    })
                  : grandUpiUri
              }
              size={210}
              label={`UPI: ${settings.upiId || 'newshreeganeshabakery@upi'}`}
              sublabel={t.eod.scanToPay}
              downloadName={`eod-upi-${date}.png`}
            />
          )}

          {/* Cash Settlement Section */}
          <div className="border-t border-cream-200 pt-4 space-y-3 no-print">
            <h3 className="text-sm font-bold text-espresso-900 flex items-center gap-2">
              <Banknote className="w-4 h-4 text-sage-600" /> {t.eod.cashOption}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-espresso-700 mb-1">
                  {t.eod.cashReceived}
                </label>
                <input
                  type="number"
                  className="input-bakery py-2 font-bold"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-espresso-700 mb-1">
                  Return / Balance
                </label>
                <div className="input-bakery py-2 bg-cream-100 font-bold text-sage-700">
                  {formatINR(cashBalance)}
                </div>
              </div>
            </div>
            <input
              type="text"
              className="input-bakery py-2 text-xs"
              placeholder="Settlement notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={settling || !eod?.totalLadi}
                onClick={() => handleSettle('upi')}
                className="btn-primary py-2.5 text-xs"
              >
                <QrCode className="w-4 h-4" /> {t.eod.settleUpi}
              </button>
              <button
                type="button"
                disabled={settling || !eod?.totalLadi}
                onClick={() => handleSettle('cash')}
                className="btn-success py-2.5 text-xs"
              >
                <Banknote className="w-4 h-4" /> {t.eod.settleCash}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
