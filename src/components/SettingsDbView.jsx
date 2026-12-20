import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  HardDrive,
  Plus,
  RefreshCw,
  Save,
  Store,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { api } from '../api';

export default function SettingsDbView({ settings, hotels, onRefresh, onToast }) {
  const [form, setForm] = useState(settings);
  const [dbStatus, setDbStatus] = useState(null);
  const [mongoUri, setMongoUri] = useState('mongodb://127.0.0.1:27017/new-shree-ganesha-bakery');
  const [dbBusy, setDbBusy] = useState(false);
  const [dbMsg, setDbMsg] = useState({ type: '', text: '' });

  // Hotel add form
  const [hotelForm, setHotelForm] = useState({ name: '', phone: '', address: '', defaultLadi: 20 });

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const loadDbStatus = async () => {
    try {
      const s = await api.getDbStatus();
      setDbStatus(s);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadDbStatus();
  }, []);

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.updateSettings(form);
      await onRefresh();
      onToast('Bakery settings saved successfully!');
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const addHotel = async (e) => {
    e.preventDefault();
    if (!hotelForm.name.trim()) return;
    try {
      await api.createHotel(hotelForm);
      setHotelForm({ name: '', phone: '', address: '', defaultLadi: 20 });
      await onRefresh();
      onToast(`Added hotel "${hotelForm.name}"!`);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const removeHotel = async (h) => {
    if (!window.confirm(`Remove "${h.name}" from hotel directory?`)) return;
    try {
      await api.deleteHotel(h.id);
      await onRefresh();
      onToast(`Removed hotel "${h.name}".`);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handleTestMongo = async () => {
    setDbBusy(true);
    setDbMsg({ type: '', text: '' });
    try {
      const res = await api.testMongo(mongoUri);
      setDbMsg({ type: 'success', text: res.message || 'MongoDB reachable!' });
    } catch (err) {
      setDbMsg({ type: 'error', text: err.message });
    } finally {
      setDbBusy(false);
    }
  };

  const handleConnectMongo = async () => {
    setDbBusy(true);
    setDbMsg({ type: '', text: '' });
    try {
      const res = await api.connectMongo(mongoUri);
      setDbStatus(res.status);
      setDbMsg({ type: 'success', text: 'Connected to MongoDB! All future saves now go to MongoDB.' });
      await onRefresh();
      onToast('Switched database to MongoDB!');
    } catch (err) {
      setDbMsg({ type: 'error', text: err.message });
    } finally {
      setDbBusy(false);
    }
  };

  const handleSyncToMongo = async () => {
    setDbBusy(true);
    setDbMsg({ type: '', text: '' });
    try {
      const res = await api.syncToMongo();
      setDbMsg({
        type: 'success',
        text: `Synced local records to MongoDB (${res.synced.hotelOrders} orders, ${res.synced.products} items, ${res.synced.hotels} hotels).`,
      });
      await loadDbStatus();
    } catch (err) {
      setDbMsg({ type: 'error', text: err.message });
    } finally {
      setDbBusy(false);
    }
  };

  const handleUseLocal = async () => {
    setDbBusy(true);
    setDbMsg({ type: '', text: '' });
    try {
      const res = await api.useLocalDb();
      setDbStatus(res.status);
      setDbMsg({ type: 'success', text: 'Switched back to built-in Local Database.' });
      await onRefresh();
    } catch (err) {
      setDbMsg({ type: 'error', text: err.message });
    } finally {
      setDbBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
          Settings, Hotels & MongoDB Database
        </h1>
        <p className="text-sm text-espresso-700/75 mt-1">
          Configure your UPI scanner ID, default ladi rate (₹14), registered hotels, and connect MongoDB anytime.
        </p>
      </div>

      {/* MongoDB Connection Option Card */}
      <div className="card-bakery p-6 space-y-5 border-crust-400/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-cream-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-espresso-900 text-crust-400 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-espresso-900">
                Database Storage (MongoDB Option)
              </h2>
              <p className="text-xs text-espresso-700/70">
                Works out-of-the-box locally, or connect your MongoDB Atlas / Local MongoDB URI directly.
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold w-fit ${
              dbStatus?.mongoConnected
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-cream-200 text-espresso-800'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                dbStatus?.mongoConnected ? 'bg-emerald-600' : 'bg-crust-500'
              }`}
            />
            Active: {dbStatus?.mongoConnected ? 'MongoDB Connected' : 'Local Persistent DB'}
          </span>
        </div>

        {/* Collection Counts */}
        {dbStatus?.counts && (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {[
              ['Hotels', dbStatus.counts.hotels],
              ['Ladi Orders', dbStatus.counts.hotelOrders],
              ['Items', dbStatus.counts.products],
              ['Cust. Bills', dbStatus.counts.customerBills],
              ['EOD Logs', dbStatus.counts.eodSettlements],
              ['Alerts', dbStatus.counts.notifications],
            ].map(([label, count]) => (
              <div key={label} className="p-3 rounded-xl bg-cream-100 text-center border border-cream-200">
                <p className="text-lg font-bold text-espresso-900">{count}</p>
                <p className="text-[11px] text-espresso-700/70">{label}</p>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-3">
          <label className="block text-xs font-semibold text-espresso-800">
            MongoDB Connection URI (Atlas or Local Compass)
          </label>
          <input
            type="text"
            className="input-bakery font-mono text-xs"
            placeholder="mongodb+srv://user:password@cluster0.mongodb.net/new-shree-ganesha-bakery"
            value={mongoUri}
            onChange={(e) => setMongoUri(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={dbBusy || !mongoUri.trim()}
              onClick={handleTestMongo}
              className="btn-secondary text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Test Connection
            </button>
            <button
              type="button"
              disabled={dbBusy || !mongoUri.trim()}
              onClick={handleConnectMongo}
              className="btn-primary text-xs"
            >
              <Database className="w-3.5 h-3.5" /> Connect & Enable MongoDB
            </button>
            {dbStatus?.mongoConnected && (
              <>
                <button
                  type="button"
                  disabled={dbBusy}
                  onClick={handleSyncToMongo}
                  className="btn-success text-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Sync Local → MongoDB
                </button>
                <button
                  type="button"
                  disabled={dbBusy}
                  onClick={handleUseLocal}
                  className="btn-secondary text-xs"
                >
                  <HardDrive className="w-3.5 h-3.5" /> Switch to Local DB
                </button>
              </>
            )}
          </div>
          {dbMsg.text && (
            <div
              className={`p-3 rounded-xl text-xs border flex items-start gap-2 ${
                dbMsg.type === 'success'
                  ? 'bg-sage-50 border-sage-600/30 text-sage-700'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {dbMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{dbMsg.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* Bakery Settings + Hotels Directory */}
      <div className="grid lg:grid-cols-2 gap-5">
        <form onSubmit={saveSettings} className="card-bakery p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-espresso-900">
            Bakery Profile & Payment QR Settings
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-espresso-800 mb-1">Bakery Name</label>
              <input
                type="text"
                className="input-bakery"
                value={form.bakeryName || ''}
                onChange={(e) => setForm({ ...form, bakeryName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-espresso-800 mb-1">
                Default Rate per Ladi (₹)
              </label>
              <input
                type="number"
                min={1}
                className="input-bakery font-bold text-crust-600"
                value={form.defaultLadiRate ?? 14}
                onChange={(e) => setForm({ ...form, defaultLadiRate: Number(e.target.value) || 14 })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-espresso-800 mb-1">
              UPI ID (for real GPay / PhonePe / Paytm QR scanners!)
            </label>
            <input
              type="text"
              className="input-bakery font-mono"
              placeholder="yourname@okaxis"
              value={form.upiId || ''}
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-espresso-800 mb-1">Phone</label>
              <input
                type="text"
                className="input-bakery"
                value={form.phone || ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-espresso-800 mb-1">Address</label>
              <input
                type="text"
                className="input-bakery"
                value={form.address || ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </div>
          <button type="submit" className="btn-primary">
            <Save className="w-4 h-4" /> Save Bakery Settings
          </button>
        </form>

        <div className="card-bakery p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-espresso-900 flex items-center gap-2">
            <Store className="w-5 h-5 text-crust-500" /> Registered Hotels ({hotels.length})
          </h2>
          <form onSubmit={addHotel} className="grid grid-cols-2 gap-2.5 bg-cream-100 p-3 rounded-xl">
            <input
              type="text"
              required
              className="input-bakery py-2 text-xs col-span-2"
              placeholder="New Hotel Name *"
              value={hotelForm.name}
              onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })}
            />
            <input
              type="text"
              className="input-bakery py-2 text-xs"
              placeholder="Phone"
              value={hotelForm.phone}
              onChange={(e) => setHotelForm({ ...hotelForm, phone: e.target.value })}
            />
            <input
              type="number"
              min={1}
              className="input-bakery py-2 text-xs"
              placeholder="Usual Ladi"
              value={hotelForm.defaultLadi}
              onChange={(e) => setHotelForm({ ...hotelForm, defaultLadi: Number(e.target.value) || 20 })}
            />
            <button type="submit" className="btn-primary py-2 text-xs col-span-2">
              <Plus className="w-3.5 h-3.5" /> Add Hotel
            </button>
          </form>

          <div className="divide-y divide-cream-200 max-h-64 overflow-y-auto">
            {hotels.map((h) => (
              <div key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm text-espresso-900">{h.name}</p>
                  <p className="text-[11px] text-espresso-700/65">
                    Usual: {h.defaultLadi} ladi {h.phone ? `· ${h.phone}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeHotel(h)}
                  className="p-1.5 rounded-lg text-espresso-700/40 hover:text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
