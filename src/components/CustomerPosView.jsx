import React, { useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Edit3,
  Minus,
  Plus,
  Printer,
  QrCode,
  Search,
  ShoppingCart,
  Trash2,
  X,
  Cookie,
} from 'lucide-react';
import { api } from '../api';
import { buildUpiUri, formatDateTime, formatINR } from '../utils/qr';
import QrCodeDisplay from './QrCodeDisplay';

const PRESET_COLORS = ['#E59A3D', '#C96F1C', '#B45309', '#92400E', '#2B7A56', '#A16207'];

export default function CustomerPosView({ t, products, settings, onRefresh, onToast }) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [cart, setCart] = useState([]); // { productId, name, rate, qty, unit }
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  // Add / Edit Product modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState({
    name: '',
    marathiName: '',
    category: 'Khari',
    rate: '',
    unit: 'pack',
    color: '#C96F1C',
  });

  // Checkout modals
  const [checkoutMode, setCheckoutMode] = useState(null); // 'upi' | 'cash' | null
  const [cashReceived, setCashReceived] = useState('');
  const [savingBill, setSavingBill] = useState(false);
  const [savedReceipt, setSavedReceipt] = useState(null);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category || 'Bakery'));
    return ['All', ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.marathiName || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const totalAmount = useMemo(
    () => Number(cart.reduce((sum, item) => sum + (Number(item.rate) || 0) * (Number(item.qty) || 0), 0).toFixed(2)),
    [cart]
  );

  const addToCart = (product) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          rate: Number(product.rate) || 0,
          qty: 1,
          unit: product.unit || 'pack',
        },
      ];
    });
  };

  const updateCartItem = (productId, patch) => {
    setCart((prev) =>
      prev
        .map((item) => (item.productId === productId ? { ...item, ...patch } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const openAddItem = () => {
    setEditingItem(null);
    setItemForm({
      name: '',
      marathiName: '',
      category: 'Khari',
      rate: '',
      unit: '250g pack',
      color: PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)],
    });
    setItemModalOpen(true);
  };

  const openEditItem = (p, e) => {
    e.stopPropagation();
    setEditingItem(p);
    setItemForm({
      name: p.name,
      marathiName: p.marathiName || '',
      category: p.category || 'Bakery',
      rate: String(p.rate),
      unit: p.unit || 'pack',
      color: p.color || '#C96F1C',
    });
    setItemModalOpen(true);
  };

  const saveProduct = async (e) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await api.updateProduct(editingItem.id, {
          ...itemForm,
          rate: Number(itemForm.rate) || 0,
        });
        onToast(`Updated "${itemForm.name}" permanently!`);
      } else {
        await api.createProduct({
          ...itemForm,
          rate: Number(itemForm.rate) || 0,
        });
        onToast(`Added "${itemForm.name}" permanently to bakery items!`);
      }
      setItemModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const deleteProduct = async (p, e) => {
    e.stopPropagation();
    if (!window.confirm(`Delete "${p.name}" from saved items?`)) return;
    try {
      await api.deleteProduct(p.id);
      setCart((prev) => prev.filter((i) => i.productId !== p.id));
      await onRefresh();
      onToast(`Removed "${p.name}".`);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const openCheckout = (mode) => {
    if (cart.length === 0) return;
    setCheckoutMode(mode);
    setCashReceived(String(totalAmount));
  };

  const finalizeBill = async (method) => {
    setSavingBill(true);
    try {
      const bill = await api.createBill({
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim(),
        items: cart,
        paymentMethod: method,
        cashReceived: method === 'cash' ? Number(cashReceived) || totalAmount : 0,
      });
      setSavedReceipt(bill);
      setCheckoutMode(null);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      await onRefresh();
      onToast(`Bill ${bill.id} saved (${method.toUpperCase()} — ${formatINR(bill.totalAmount)})!`);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSavingBill(false);
    }
  };

  const changeReturn = Math.max(0, (Number(cashReceived) || 0) - totalAmount);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-espresso-900">
            {t.pos.title}
          </h1>
          <p className="text-sm text-espresso-700/75 mt-1">{t.pos.subtitle}</p>
        </div>
        <button type="button" onClick={openAddItem} className="btn-primary py-2.5 px-5 shrink-0">
          <Plus className="w-4 h-4" /> {t.pos.addItem}
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Product Catalog */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="card-bakery p-3.5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-espresso-700/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                className="input-bakery pl-10 py-2"
                placeholder="Search Khari, Butter, Toast, Nankatai..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    categoryFilter === cat
                      ? 'bg-crust-500 text-white'
                      : 'bg-cream-100 text-espresso-700 hover:bg-cream-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {filteredProducts.map((p) => {
              const inCart = cart.find((i) => i.productId === p.id);
              return (
                <div
                  key={p.id}
                  onClick={() => addToCart(p)}
                  className={`card-bakery p-4 cursor-pointer transition hover:-translate-y-0.5 hover:border-crust-400 relative group ${
                    inCart ? 'ring-2 ring-crust-500 bg-cream-100/60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
                      style={{ backgroundColor: p.color || '#C96F1C' }}
                    >
                      <Cookie className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-1 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition">
                      <button
                        type="button"
                        onClick={(e) => openEditItem(p, e)}
                        title="Edit item"
                        className="p-1.5 rounded-lg hover:bg-cream-200 text-espresso-700"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => deleteProduct(p, e)}
                        title="Delete item"
                        className="p-1.5 rounded-lg hover:bg-red-50 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="font-bold text-sm text-espresso-900 leading-tight">{p.name}</p>
                  {p.marathiName && (
                    <p className="text-[11px] text-espresso-700/65 mt-0.5">{p.marathiName}</p>
                  )}
                  <div className="flex items-end justify-between mt-3">
                    <div>
                      <p className="text-lg font-bold text-crust-600">₹{p.rate}</p>
                      <p className="text-[10px] text-espresso-700/55 uppercase font-medium">
                        {p.unit}
                      </p>
                    </div>
                    {inCart ? (
                      <span className="px-2 py-0.5 rounded-full bg-crust-500 text-white text-xs font-bold">
                        ×{inCart.qty}
                      </span>
                    ) : (
                      <span className="w-7 h-7 rounded-full bg-cream-200 text-crust-700 flex items-center justify-center group-hover:bg-crust-500 group-hover:text-white transition">
                        <Plus className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Inline Quick Add Item Card */}
            <button
              type="button"
              onClick={openAddItem}
              className="rounded-2xl border-2 border-dashed border-cream-300 hover:border-crust-400 bg-cream-50 hover:bg-cream-100 p-4 flex flex-col items-center justify-center gap-2 text-crust-600 transition min-h-[140px]"
            >
              <span className="w-10 h-10 rounded-full bg-cream-200 flex items-center justify-center">
                <Plus className="w-5 h-5" />
              </span>
              <span className="font-bold text-sm">{t.pos.addItem}</span>
              <span className="text-[11px] text-espresso-700/60">Saves permanently</span>
            </button>
          </div>
        </div>

        {/* Live Customer Bill Panel */}
        <div className="card-bakery p-5 lg:col-span-5 xl:col-span-4 space-y-4 lg:sticky lg:top-6">
          <div className="flex items-center justify-between border-b border-cream-200 pb-3">
            <h2 className="font-display text-lg font-bold text-espresso-900 flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-crust-500" />
              {t.pos.currentBill}
            </h2>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                {t.pos.clearBill}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              className="input-bakery py-2 text-xs"
              placeholder={t.pos.customerName}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
            <input
              type="tel"
              className="input-bakery py-2 text-xs"
              placeholder={t.pos.customerPhone}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
            />
          </div>

          {cart.length === 0 ? (
            <div className="py-10 text-center text-sm text-espresso-700/60 bg-cream-50 rounded-xl border border-dashed border-cream-300 px-4">
              {t.pos.emptyCart}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {cart.map((item) => (
                <div
                  key={item.productId}
                  className="p-3 rounded-xl bg-cream-50 border border-cream-200 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-espresso-900 truncate">{item.name}</span>
                    <button
                      type="button"
                      onClick={() => updateCartItem(item.productId, { qty: 0 })}
                      className="text-espresso-700/40 hover:text-red-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-espresso-700/60">₹</span>
                      <input
                        type="number"
                        min={0}
                        className="w-16 rounded-lg border border-cream-300 bg-white px-2 py-1 text-xs font-bold text-espresso-900"
                        value={item.rate}
                        title="Edit rate for this bill"
                        onChange={(e) =>
                          updateCartItem(item.productId, { rate: Math.max(0, Number(e.target.value) || 0) })
                        }
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCartItem(item.productId, { qty: item.qty - 1 })}
                        className="w-6 h-6 rounded-lg bg-cream-200 hover:bg-cream-300 flex items-center justify-center"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        className="w-10 text-center rounded-lg border border-cream-300 bg-white py-0.5 text-xs font-bold"
                        value={item.qty}
                        onChange={(e) =>
                          updateCartItem(item.productId, { qty: Math.max(1, Number(e.target.value) || 1) })
                        }
                      />
                      <button
                        type="button"
                        onClick={() => updateCartItem(item.productId, { qty: item.qty + 1 })}
                        className="w-6 h-6 rounded-lg bg-cream-200 hover:bg-cream-300 flex items-center justify-center"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="font-bold text-sm text-crust-600 min-w-[58px] text-right">
                      {formatINR(item.rate * item.qty)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t-2 border-dashed border-cream-300 pt-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-espresso-700">
                {t.common.total} ({cart.reduce((s, i) => s + i.qty, 0)} items)
              </span>
              <span className="text-2xl font-bold text-espresso-900">{formatINR(totalAmount)}</span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => openCheckout('upi')}
                className="btn-primary py-3 text-sm w-full"
              >
                <QrCode className="w-4 h-4" /> {t.pos.generateQr}
              </button>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => openCheckout('cash')}
                className="btn-success py-3 text-sm w-full"
              >
                <Banknote className="w-4 h-4" /> {t.pos.cashPayment}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Add / Edit Item Modal */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 bg-espresso-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={saveProduct}
            className="bg-white rounded-3xl border border-cream-300 shadow-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-espresso-900">
                {editingItem ? t.pos.editItem : t.pos.addItem}
              </h3>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="p-2 rounded-xl hover:bg-cream-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-espresso-800 mb-1">
                {t.pos.itemName} *
              </label>
              <input
                type="text"
                required
                className="input-bakery"
                placeholder="e.g. Surti Khari / Cream Roll"
                value={itemForm.name}
                onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-espresso-800 mb-1">
                {t.pos.marathiName}
              </label>
              <input
                type="text"
                className="input-bakery"
                placeholder="e.g. सुरती खारी"
                value={itemForm.marathiName}
                onChange={(e) => setItemForm({ ...itemForm, marathiName: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-espresso-800 mb-1">
                  {t.common.rate} (₹) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  className="input-bakery font-bold"
                  placeholder="60"
                  value={itemForm.rate}
                  onChange={(e) => setItemForm({ ...itemForm, rate: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-espresso-800 mb-1">
                  {t.pos.unit}
                </label>
                <input
                  type="text"
                  className="input-bakery"
                  placeholder="250g pack / piece"
                  value={itemForm.unit}
                  onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-espresso-800 mb-1">
                {t.pos.category}
              </label>
              <select
                className="input-bakery"
                value={itemForm.category}
                onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
              >
                <option>Khari</option>
                <option>Butter</option>
                <option>Toast & Rusk</option>
                <option>Biscuits</option>
                <option>Bread & Pav</option>
                <option>Cakes & Rolls</option>
                <option>Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-espresso-800 mb-1.5">Card Color</label>
              <div className="flex gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setItemForm({ ...itemForm, color: c })}
                    className={`w-7 h-7 rounded-full border-2 transition ${
                      itemForm.color === c ? 'border-espresso-900 scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="btn-secondary flex-1"
              >
                {t.common.cancel}
              </button>
              <button type="submit" className="btn-primary flex-1">
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Checkout Modal (UPI Scanner or Cash) */}
      {checkoutMode && (
        <div className="fixed inset-0 z-50 bg-espresso-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-cream-300 shadow-2xl max-w-md w-full p-6 space-y-4 relative">
            <button
              type="button"
              onClick={() => setCheckoutMode(null)}
              className="absolute right-4 top-4 p-2 rounded-xl hover:bg-cream-200"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="text-center">
              <h3 className="font-display text-xl font-bold text-espresso-900">
                {checkoutMode === 'upi' ? 'Customer Bill UPI Scanner' : 'Cash Bill Payment'}
              </h3>
              <p className="text-3xl font-bold text-crust-600 mt-1">{formatINR(totalAmount)}</p>
              <p className="text-xs text-espresso-700/70 mt-0.5">
                {customerName || 'Walk-in Customer'} · {cart.length} item(s)
              </p>
            </div>

            {checkoutMode === 'upi' ? (
              <>
                <QrCodeDisplay
                  value={buildUpiUri({
                    upiId: settings.upiId,
                    payeeName: settings.bakeryName,
                    amount: totalAmount,
                    note: `Bakery Bill - ${customerName || 'Customer'}`,
                  })}
                  size={220}
                  label={`UPI: ${settings.upiId || 'newshreeganeshabakery@upi'}`}
                  sublabel="Customer can scan using GPay, PhonePe, or Paytm"
                  downloadName="customer-bill-qr.png"
                />
                <button
                  type="button"
                  disabled={savingBill}
                  onClick={() => finalizeBill('upi')}
                  className="btn-success w-full py-3"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {savingBill ? 'Saving...' : t.pos.completeUpi}
                </button>
              </>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-espresso-800 mb-1">
                    Cash Received (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    className="input-bakery text-xl font-bold"
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {[totalAmount, 100, 200, 500, 1000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setCashReceived(String(amt))}
                      className="px-3 py-1.5 rounded-lg bg-cream-100 hover:bg-cream-200 border border-cream-300 text-xs font-bold"
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>
                <div className="p-4 rounded-xl bg-sage-50 border border-sage-600/25 flex items-center justify-between">
                  <span className="text-sm font-semibold text-sage-700">{t.pos.changeReturn}</span>
                  <span className="text-2xl font-bold text-sage-700">{formatINR(changeReturn)}</span>
                </div>
                <button
                  type="button"
                  disabled={savingBill}
                  onClick={() => finalizeBill('cash')}
                  className="btn-success w-full py-3"
                >
                  <Banknote className="w-4 h-4" />
                  {savingBill ? 'Saving...' : t.pos.completeCash}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {savedReceipt && (
        <div className="fixed inset-0 z-50 bg-espresso-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-cream-300 shadow-2xl max-w-sm w-full p-6 space-y-4">
            <div className="text-center border-b border-dashed border-cream-300 pb-3">
              <CheckCircle2 className="w-10 h-10 text-sage-600 mx-auto mb-1 no-print" />
              <h3 className="font-display text-xl font-bold text-espresso-900">{settings.bakeryName}</h3>
              <p className="text-xs text-espresso-700/70">{settings.address}</p>
              <p className="text-xs font-mono text-espresso-700 mt-1">
                {savedReceipt.id} · {formatDateTime(savedReceipt.createdAt)}
              </p>
              <p className="text-xs text-espresso-700 mt-0.5">
                Customer: <strong>{savedReceipt.customerName}</strong>
              </p>
            </div>
            <div className="space-y-1.5 text-sm">
              {savedReceipt.items.map((it, i) => (
                <div key={i} className="flex justify-between">
                  <span>
                    {it.name} × {it.qty} <span className="text-xs text-espresso-700/60">(@₹{it.rate})</span>
                  </span>
                  <span className="font-semibold">{formatINR(it.subtotal)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-dashed border-cream-300 pt-3 flex justify-between font-bold text-base">
              <span>Total ({savedReceipt.paymentMethod.toUpperCase()})</span>
              <span className="text-crust-600">{formatINR(savedReceipt.totalAmount)}</span>
            </div>
            {savedReceipt.paymentMethod === 'cash' && (
              <p className="text-xs text-espresso-700/75 text-right">
                Cash: {formatINR(savedReceipt.cashReceived)} · Change: {formatINR(savedReceipt.changeGiven)}
              </p>
            )}
            <div className="flex gap-2 pt-2 no-print">
              <button type="button" onClick={() => window.print()} className="btn-secondary flex-1">
                <Printer className="w-4 h-4" /> Print
              </button>
              <button type="button" onClick={() => setSavedReceipt(null)} className="btn-primary flex-1">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
