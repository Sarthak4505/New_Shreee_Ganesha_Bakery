import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Bell,
  CheckCircle2,
  Clock,
  IndianRupee,
  Package,
  QrCode,
  ShoppingBag,
  ArrowRight,
  ScanLine,
} from 'lucide-react';
import { formatDateTime, formatINR, getTodayDate } from '../utils/qr';

export default function DashboardView({
  t,
  orders,
  bills,
  notifications,
  settings,
  onNavigate,
  onAcceptOrder,
  onOpenScanner,
}) {
  const today = getTodayDate();

  const stats = useMemo(() => {
    const todayOrders = orders.filter((o) => o.deliveryDate === today && o.status !== 'rejected');
    const todayLadi = todayOrders.reduce((s, o) => s + (Number(o.ladiQty) || 0), 0);
    const todayCost = todayLadi * (Number(settings.defaultLadiRate) || 14);
    const pendingCount = orders.filter((o) => o.status === 'pending').length;
    const todayBills = bills.filter((b) => (b.createdAt || '').slice(0, 10) === today);
    const retailSales = todayBills.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
    return { todayLadi, todayCost, pendingCount, retailSales, todayBillsCount: todayBills.length };
  }, [orders, bills, today, settings.defaultLadiRate]);

  const sevenDayData = useMemo(() => {
    const map = new Map();
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
      map.set(key, { label, ladi: 0 });
    }
    for (const o of orders) {
      if (o.status === 'rejected') continue;
      if (map.has(o.deliveryDate)) {
        map.get(o.deliveryDate).ladi += Number(o.ladiQty) || 0;
      }
    }
    return Array.from(map.values());
  }, [orders]);

  const pendingOrders = orders.filter((o) => o.status === 'pending').slice(0, 5);
  const recentAlerts = notifications.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-espresso-900 via-espresso-800 to-crust-700 text-cream-50 p-6 sm:p-8 shadow-warm">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-cream-200 text-xs font-semibold mb-3">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {settings.bakeryName} · ₹{settings.defaultLadiRate || 14} / {t.common.ladi}
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {t.dashboard.welcome}
            </h1>
            <p className="text-cream-200/80 text-sm mt-2">{t.dashboard.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('orders', 'portal')}
              className="px-4 py-2.5 rounded-xl bg-crust-400 hover:bg-crust-500 text-espresso-900 font-bold text-sm inline-flex items-center gap-2 transition shadow-md"
            >
              <Package className="w-4 h-4" /> {t.dashboard.newHotelOrder}
            </button>
            <button
              type="button"
              onClick={onOpenScanner}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm inline-flex items-center gap-2 backdrop-blur-sm transition border border-white/15"
            >
              <ScanLine className="w-4 h-4" /> {t.dashboard.scanQr}
            </button>
          </div>
        </div>
        <div className="absolute -right-12 -bottom-16 w-64 h-64 rounded-full bg-crust-400/20 blur-3xl pointer-events-none" />
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-bakery p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-espresso-700/75">{t.dashboard.todayLadi}</span>
            <span className="p-2 rounded-xl bg-cream-200 text-crust-600">
              <Package className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-espresso-900">{stats.todayLadi}</p>
          <p className="text-xs text-espresso-700/60 mt-1">
            @ ₹{settings.defaultLadiRate || 14} / {t.common.ladi}
          </p>
        </div>

        <div className="card-bakery p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-espresso-700/75">{t.dashboard.pendingOrders}</span>
            <span className="p-2 rounded-xl bg-amber-100 text-amber-700">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-espresso-900">{stats.pendingCount}</p>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="text-xs font-semibold text-crust-600 hover:underline mt-1 inline-flex items-center gap-1"
          >
            Review now <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="card-bakery p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-espresso-700/75">{t.dashboard.todayRevenue}</span>
            <span className="p-2 rounded-xl bg-sage-100 text-sage-700">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-espresso-900">{formatINR(stats.todayCost)}</p>
          <button
            type="button"
            onClick={() => onNavigate('eod')}
            className="text-xs font-semibold text-sage-700 hover:underline mt-1 inline-flex items-center gap-1"
          >
            {t.dashboard.eodScanner} <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="card-bakery p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-espresso-700/75">{t.dashboard.retailSales}</span>
            <span className="p-2 rounded-xl bg-orange-100 text-orange-700">
              <ShoppingBag className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-espresso-900">{formatINR(stats.retailSales)}</p>
          <p className="text-xs text-espresso-700/60 mt-1">{stats.todayBillsCount} customer bills today</p>
        </div>
      </div>

      {/* Quick Actions Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: t.dashboard.newHotelOrder, icon: Package, action: () => onNavigate('orders', 'portal'), tone: 'hover:border-crust-400' },
          { label: t.dashboard.openPos, icon: ShoppingBag, action: () => onNavigate('pos'), tone: 'hover:border-crust-400' },
          { label: t.dashboard.eodScanner, icon: QrCode, action: () => onNavigate('eod'), tone: 'hover:border-sage-600/50' },
          { label: t.dashboard.scanQr, icon: ScanLine, action: onOpenScanner, tone: 'hover:border-sage-600/50' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className={`card-bakery p-3.5 flex items-center gap-3 text-left transition hover:-translate-y-0.5 ${item.tone}`}
            >
              <div className="p-2 rounded-xl bg-cream-100 text-crust-600 shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-xs sm:text-sm font-semibold text-espresso-900 leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Chart + Pending Approvals */}
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="card-bakery p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-lg text-espresso-900">
              {t.dashboard.sevenDayTrend}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('graphs')}
              className="text-xs font-semibold text-crust-600 hover:underline inline-flex items-center gap-1"
            >
              Full Hotel Graphs <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sevenDayData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F4E2C4" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#5C3A2B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#5C3A2B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#26150E',
                    color: '#FFF8EE',
                    borderRadius: 12,
                    border: 'none',
                    fontSize: 12,
                  }}
                  formatter={(v) => [`${v} ladi`, 'Delivered']}
                />
                <Bar dataKey="ladi" fill="#C96F1C" radius={[8, 8, 0, 0]} maxBarSize={46} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-bakery p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold text-lg text-espresso-900">{t.dashboard.pendingTitle}</h2>
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
              {pendingOrders.length}
            </span>
          </div>
          {pendingOrders.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-espresso-700/60">
              <CheckCircle2 className="w-8 h-8 text-sage-600 mb-2" />
              <p className="text-sm font-medium">All orders reviewed!</p>
            </div>
          ) : (
            <div className="space-y-2.5 flex-1">
              {pendingOrders.map((o) => (
                <div
                  key={o.id}
                  className="p-3 rounded-xl bg-cream-100 border border-cream-200 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-espresso-900 truncate">{o.hotelName}</p>
                    <p className="text-xs text-espresso-700/70">
                      {o.ladiQty > 0 ? `${o.ladiQty} ladi` : ''}
                      {o.ladiQty > 0 && o.extraItems?.length ? ' + ' : ''}
                      {o.extraItems?.map((it) => `${it.qty}× ${it.name}`).join(', ')}
                      {' · '}
                      {formatINR(o.totalAmount)} · {o.deliverySlot}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAcceptOrder(o.id)}
                    className="btn-success py-1.5 px-3 text-xs shrink-0"
                  >
                    {t.orders.accept}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Scan & Order Notifications */}
      <div className="card-bakery p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display font-bold text-lg text-espresso-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-crust-500" />
            {t.dashboard.recentAlerts}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('history', 'notifications')}
            className="text-xs font-semibold text-crust-600 hover:underline"
          >
            View all
          </button>
        </div>
        {recentAlerts.length === 0 ? (
          <p className="text-sm text-espresso-700/60 py-4">{t.common.noData}</p>
        ) : (
          <div className="divide-y divide-cream-200">
            {recentAlerts.map((n) => (
              <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
                      n.type === 'delivery_verified'
                        ? 'bg-sage-600'
                        : n.type === 'new_order'
                        ? 'bg-amber-500'
                        : 'bg-crust-500'
                    }`}
                  />
                  <div>
                    <p className="text-sm font-semibold text-espresso-900">{n.title}</p>
                    <p className="text-xs text-espresso-700/75">{n.message}</p>
                  </div>
                </div>
                <span className="text-[11px] text-espresso-700/50 shrink-0">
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
