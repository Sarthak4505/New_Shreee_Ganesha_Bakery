import React, { useMemo, useState } from 'react';
import { Bell, Download, Receipt, Search, Store, CalendarCheck } from 'lucide-react';
import { exportToCsv, formatDateTime, formatINR } from '../utils/qr';

export default function HistoryView({
  t,
  hotels,
  orders,
  bills,
  settlements,
  notifications,
  initialSubTab = 'orders',
}) {
  const [tab, setTab] = useState(initialSubTab);
  const [search, setSearch] = useState('');
  const [hotelFilter, setHotelFilter] = useState('all');

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (hotelFilter !== 'all' && o.hotelId !== hotelFilter) return false;
      if (!q) return true;
      return (
        o.hotelName.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q) ||
        (o.deliveryDate || '').includes(q) ||
        (o.qrToken || '').toLowerCase().includes(q)
      );
    });
  }, [orders, search, hotelFilter]);

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bills.filter((b) => {
      if (!q) return true;
      return (
        (b.customerName || '').toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        (b.items || []).some((it) => it.name.toLowerCase().includes(q))
      );
    });
  }, [bills, search]);

  const handleExport = () => {
    if (tab === 'orders') {
      exportToCsv(
        'hotel-ladi-history.csv',
        filteredOrders.map((o) => ({
          OrderID: o.id,
          Date: o.deliveryDate,
          Hotel: o.hotelName,
          LadiQty: o.ladiQty,
          Rate: o.ratePerLadi,
          Total: o.totalAmount,
          Status: o.status,
          PaymentStatus: o.paymentStatus,
          PaymentMethod: o.paymentMethod,
          QRToken: o.qrToken,
          VerifiedAt: o.verifiedAt || '',
        }))
      );
    } else if (tab === 'bills') {
      exportToCsv(
        'customer-bills-history.csv',
        filteredBills.map((b) => ({
          BillID: b.id,
          Date: b.createdAt,
          Customer: b.customerName,
          Phone: b.customerPhone,
          Items: b.items.map((i) => `${i.name} x${i.qty}`).join('; '),
          Total: b.totalAmount,
          PaymentMethod: b.paymentMethod,
        }))
      );
    } else if (tab === 'eod') {
      exportToCsv('eod-settlements.csv', settlements);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
            Complete Bakery History
          </h1>
          <p className="text-sm text-espresso-700/75 mt-1">
            Full searchable archive of hotel ladi deliveries, QR scan logs, EOD settlements & customer bills.
          </p>
        </div>
        {tab !== 'notifications' && (
          <button type="button" onClick={handleExport} className="btn-secondary text-xs shrink-0">
            <Download className="w-4 h-4" /> {t.common.exportCsv}
          </button>
        )}
      </div>

      {/* Tabs + Search */}
      <div className="card-bakery p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'orders', label: `Hotel Ladi (${orders.length})`, icon: Store },
            { id: 'bills', label: `Customer Bills (${bills.length})`, icon: Receipt },
            { id: 'eod', label: `EOD Settlements (${settlements.length})`, icon: CalendarCheck },
            { id: 'notifications', label: `Scan Alerts (${notifications.length})`, icon: Bell },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                  tab === item.id
                    ? 'bg-crust-500 text-white'
                    : 'bg-cream-100 text-espresso-700 hover:bg-cream-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {item.label}
              </button>
            );
          })}
        </div>

        {(tab === 'orders' || tab === 'bills') && (
          <div className="flex items-center gap-2">
            {tab === 'orders' && (
              <select
                className="input-bakery py-1.5 text-xs w-auto"
                value={hotelFilter}
                onChange={(e) => setHotelFilter(e.target.value)}
              >
                <option value="all">{t.common.allHotels}</option>
                {hotels.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            )}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-espresso-700/50 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                className="input-bakery pl-8 py-1.5 text-xs w-48"
                placeholder={t.common.search}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Tables */}
      <div className="card-bakery overflow-x-auto">
        {tab === 'orders' && (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-cream-100/70 border-b border-cream-200 text-left text-xs text-espresso-700/80 uppercase">
                <th className="py-3 px-4">Date / ID</th>
                <th className="py-3 px-4">Hotel</th>
                <th className="py-3 px-4 text-right">Ladi</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">QR Scanned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {filteredOrders.slice(0, 120).map((o) => (
                <tr key={o.id} className="hover:bg-cream-50">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-espresso-900">{o.deliveryDate}</p>
                    <p className="text-[11px] font-mono text-espresso-700/60">{o.id}</p>
                  </td>
                  <td className="py-3 px-4 font-semibold">{o.hotelName}</td>
                  <td className="py-3 px-4 text-right font-bold text-crust-600">{o.ladiQty}</td>
                  <td className="py-3 px-4 text-right font-semibold">{formatINR(o.totalAmount)}</td>
                  <td className="py-3 px-4">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-cream-200 text-espresso-800 capitalize">
                      {o.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {o.paymentStatus === 'paid' ? (
                      <span className="text-sage-700 font-bold">
                        Paid ({(o.paymentMethod || '').toUpperCase()})
                      </span>
                    ) : (
                      <span className="text-amber-700 font-semibold">Unpaid</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-espresso-700/70">
                    {o.verifiedAt ? formatDateTime(o.verifiedAt) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'bills' && (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-cream-100/70 border-b border-cream-200 text-left text-xs text-espresso-700/80 uppercase">
                <th className="py-3 px-4">Bill ID / Time</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {filteredBills.map((b) => (
                <tr key={b.id} className="hover:bg-cream-50">
                  <td className="py-3 px-4">
                    <p className="font-mono font-semibold text-xs">{b.id}</p>
                    <p className="text-[11px] text-espresso-700/60">{formatDateTime(b.createdAt)}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold">{b.customerName}</p>
                    {b.customerPhone && (
                      <p className="text-[11px] text-espresso-700/60">{b.customerPhone}</p>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-espresso-700">
                    {b.items.map((it) => `${it.name} ×${it.qty}`).join(', ')}
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-crust-600">
                    {formatINR(b.totalAmount)}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                        b.paymentMethod === 'upi'
                          ? 'bg-cream-200 text-crust-700'
                          : 'bg-sage-100 text-sage-700'
                      }`}
                    >
                      {b.paymentMethod}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'eod' && (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-cream-100/70 border-b border-cream-200 text-left text-xs text-espresso-700/80 uppercase">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Total Ladi</th>
                <th className="py-3 px-4 text-right">Rate</th>
                <th className="py-3 px-4 text-right">Total Amount</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Settled At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {settlements.map((s) => (
                <tr key={s.id} className="hover:bg-cream-50">
                  <td className="py-3 px-4 font-bold">{s.date}</td>
                  <td className="py-3 px-4 text-right font-semibold">{s.totalLadi}</td>
                  <td className="py-3 px-4 text-right">₹{s.ratePerLadi}</td>
                  <td className="py-3 px-4 text-right font-bold text-crust-600">
                    {formatINR(s.totalAmount)}
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sage-100 text-sage-700 uppercase">
                      {s.paymentMethod}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-espresso-700/70">
                    {formatDateTime(s.settledAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'notifications' && (
          <div className="divide-y divide-cream-100">
            {notifications.map((n) => (
              <div key={n.id} className="p-4 flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-espresso-900">{n.title}</p>
                  <p className="text-xs text-espresso-700/80 mt-0.5">{n.message}</p>
                </div>
                <span className="text-[11px] text-espresso-700/55 shrink-0">
                  {formatDateTime(n.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
