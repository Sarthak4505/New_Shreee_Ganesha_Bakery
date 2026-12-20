import React, { useEffect, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { BarChart3, IndianRupee, Package, TrendingUp, ClipboardList } from 'lucide-react';
import { api } from '../api';
import { formatINR } from '../utils/qr';

const BAR_COLORS = ['#C96F1C', '#E59A3D', '#2B7A56', '#843F0E', '#D97706', '#5C3A2B'];

export default function HotelGraphsView({ t, hotels }) {
  const [hotelId, setHotelId] = useState('all');
  const [range, setRange] = useState('day'); // day | week | month
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getHotelAnalytics(hotelId, range)
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hotelId, range]);

  const selectedHotelName =
    hotelId === 'all' ? t.common.allHotels : hotels.find((h) => h.id === hotelId)?.name || 'Hotel';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
            {t.graphs.title}
          </h1>
          <p className="text-sm text-espresso-700/75 mt-1">{t.graphs.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            className="input-bakery w-auto min-w-[200px] font-semibold"
            value={hotelId}
            onChange={(e) => setHotelId(e.target.value)}
          >
            <option value="all">{t.common.allHotels}</option>
            {hotels.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>

          <div className="flex gap-1 p-1 bg-cream-200/80 rounded-xl border border-cream-300">
            {[
              { id: 'day', label: t.graphs.dayWise },
              { id: 'week', label: t.graphs.weekWise },
              { id: 'month', label: t.graphs.monthWise },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  range === r.id ? 'bg-white text-crust-600 shadow-sm' : 'text-espresso-700'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t.graphs.totalLadi, value: data?.summary?.totalLadi ?? '—', icon: Package, tone: 'bg-cream-200 text-crust-600' },
          { label: t.graphs.avgLadi, value: `${data?.summary?.avgLadi ?? '—'} ladi`, icon: TrendingUp, tone: 'bg-amber-100 text-amber-700' },
          { label: t.graphs.totalCost, value: data ? formatINR(data.summary.totalAmount) : '—', icon: IndianRupee, tone: 'bg-sage-100 text-sage-700' },
          { label: t.graphs.totalOrders, value: data?.summary?.totalOrders ?? '—', icon: ClipboardList, tone: 'bg-orange-100 text-orange-700' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="card-bakery p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-espresso-700/75">{kpi.label}</span>
                <span className={`p-2 rounded-xl ${kpi.tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="text-2xl font-bold text-espresso-900">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      {/* Main Day/Week/Month Chart */}
      <div className="card-bakery p-5 sm:p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-display text-lg font-bold text-espresso-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-crust-500" />
              {selectedHotelName} —{' '}
              {range === 'day'
                ? t.graphs.dayWise
                : range === 'week'
                ? t.graphs.weekWise
                : t.graphs.monthWise}
            </h2>
            <p className="text-xs text-espresso-700/60 mt-0.5">
              Showing total ladi delivered and revenue (@ ₹{data?.ratePerLadi || 14}/ladi)
            </p>
          </div>
        </div>

        <div className="h-80">
          {loading || !data ? (
            <div className="h-full flex items-center justify-center text-sm text-espresso-700/60">
              {t.common.loading}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              {range === 'day' ? (
                <AreaChart data={data.series} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ladiGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C96F1C" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#C96F1C" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F4E2C4" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5C3A2B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#5C3A2B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#26150E',
                      color: '#FFF8EE',
                      borderRadius: 12,
                      border: 'none',
                      fontSize: 12,
                    }}
                    formatter={(val, name) => [
                      name === 'ladi' ? `${val} ladi` : formatINR(val),
                      name === 'ladi' ? 'Ladi Count' : 'Cost',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="ladi"
                    stroke="#C96F1C"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#ladiGrad)"
                  />
                </AreaChart>
              ) : (
                <BarChart data={data.series} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F4E2C4" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5C3A2B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#5C3A2B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#26150E',
                      color: '#FFF8EE',
                      borderRadius: 12,
                      border: 'none',
                      fontSize: 12,
                    }}
                    formatter={(val) => [`${val} ladi`, 'Ladi Count']}
                  />
                  <Bar dataKey="ladi" fill="#C96F1C" radius={[10, 10, 0, 0]} maxBarSize={56} />
                </BarChart>
              )}
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Per-hotel 30-day Comparison */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card-bakery p-5 sm:p-6">
          <h3 className="font-display font-bold text-lg text-espresso-900 mb-4">
            {t.graphs.hotelRanking}
          </h3>
          <div className="h-72">
            {data?.hotelBreakdown?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.hotelBreakdown}
                  layout="vertical"
                  margin={{ top: 0, right: 20, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F4E2C4" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#5C3A2B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="hotelName"
                    width={130}
                    tick={{ fontSize: 11, fill: '#26150E', fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#26150E',
                      color: '#FFF8EE',
                      borderRadius: 12,
                      border: 'none',
                      fontSize: 12,
                    }}
                    formatter={(val) => [`${val} ladi`, '30-Day Total']}
                  />
                  <Bar dataKey="ladi" radius={[0, 8, 8, 0]} maxBarSize={28}>
                    {data.hotelBreakdown.map((_, idx) => (
                      <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-espresso-700/60">
                {t.common.noData}
              </div>
            )}
          </div>
        </div>

        <div className="card-bakery p-5 sm:p-6 overflow-x-auto">
          <h3 className="font-display font-bold text-lg text-espresso-900 mb-4">
            Hotel Summary Table
          </h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-cream-200 text-left text-xs text-espresso-700/70 uppercase">
                <th className="py-2 pr-3">Hotel</th>
                <th className="py-2 px-3 text-right">Ladi</th>
                <th className="py-2 px-3 text-right">Orders</th>
                <th className="py-2 pl-3 text-right">Total ₹</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {(data?.hotelBreakdown || []).map((row) => (
                <tr
                  key={row.hotelId}
                  onClick={() => setHotelId(row.hotelId)}
                  className="hover:bg-cream-100/70 cursor-pointer transition"
                >
                  <td className="py-3 pr-3 font-semibold text-espresso-900">{row.hotelName}</td>
                  <td className="py-3 px-3 text-right font-bold text-crust-600">{row.ladi}</td>
                  <td className="py-3 px-3 text-right text-espresso-700">{row.orders}</td>
                  <td className="py-3 pl-3 text-right font-semibold">{formatINR(row.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
