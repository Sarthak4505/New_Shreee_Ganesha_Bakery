import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarCheck,
  ClipboardList,
  Croissant,
  History,
  LayoutDashboard,
  Menu,
  ScanLine,
  Settings,
  ShoppingBag,
  X,
  CheckCircle2,
  AlertCircle,
  Languages,
  Share2,
} from 'lucide-react';
import { api } from './api';
import { translations } from './i18n';
import { formatDateTime } from './utils/qr';
import { playChime } from './utils/sound';
import DashboardView from './components/DashboardView';
import HotelOrdersView from './components/HotelOrdersView';
import HotelGraphsView from './components/HotelGraphsView';
import EodSettlementView from './components/EodSettlementView';
import CustomerPosView from './components/CustomerPosView';
import HistoryView from './components/HistoryView';
import SettingsDbView from './components/SettingsDbView';
import QrScannerPanel from './components/QrScannerModal';
import VerifyPage from './components/VerifyPage';
import HotelPortalSite from './components/HotelPortalSite';
import SharePortalModal from './components/SharePortalModal';

export default function App() {
  // Dedicated separate Hotel Owner Ordering Website: /hotel
  const isHotelPortal = /^\/hotel(\/|$)/i.test(window.location.pathname);

  // Check if opened directly via QR scan URL: /verify/<TOKEN>
  const verifyMatch = window.location.pathname.match(/^\/verify\/([^/]+)/i);
  const [verifyToken, setVerifyToken] = useState(verifyMatch ? decodeURIComponent(verifyMatch[1]) : null);

  const [lang, setLang] = useState(() => localStorage.getItem('bakery_lang') || 'en');
  const [activeView, setActiveView] = useState('dashboard');
  const [subTabHint, setSubTabHint] = useState(undefined);
  const [navNonce, setNavNonce] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [networkInfo, setNetworkInfo] = useState(null);

  const [settings, setSettings] = useState({
    bakeryName: 'New Shree Ganesha Bakery',
    bakeryMarathiName: 'न्यू श्री गणेश बेकरी',
    upiId: 'newshreeganeshabakery@upi',
    defaultLadiRate: 14,
  });
  const [hotels, setHotels] = useState([]);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [bills, setBills] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [loading, setLoading] = useState(true);
  const notifRef = useRef(null);

  const t = translations[lang] || translations.en;

  const pushToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [s, h, o, p, b, e, n] = await Promise.all([
        api.getSettings(),
        api.getHotels(),
        api.getOrders(),
        api.getProducts(),
        api.getBills(),
        api.getEodHistory(),
        api.getNotifications(),
      ]);
      setSettings(s);
      setHotels(h);
      setOrders(o);
      setProducts(p);
      setBills(b);
      setSettlements(e);
      setNotifications(n);
    } catch (err) {
      pushToast(`Failed to load data: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    if (verifyToken || isHotelPortal) return;
    refreshAll();
    fetch('/api/network-info')
      .then((r) => r.json())
      .then((d) => setNetworkInfo(d))
      .catch(() => {});
  }, [refreshAll, verifyToken, isHotelPortal]);

  // Real-time Server-Sent Events for instant owner notifications on QR scan / new order!
  useEffect(() => {
    if (verifyToken || isHotelPortal) return;
    const es = new EventSource('/api/events');

    es.addEventListener('notification', (event) => {
      try {
        const notif = JSON.parse(event.data);
        setNotifications((prev) => {
          if (prev.some((x) => x.id === notif.id)) return prev;
          return [notif, ...prev].slice(0, 100);
        });
        if (notif.type === 'delivery_verified') {
          playChime('verify');
          pushToast(`🔔 ${notif.title}: ${notif.message}`, 'success');
        } else if (notif.type === 'new_order') {
          playChime('order');
          pushToast(`📦 ${notif.title}: ${notif.message}`, 'info');
        }
      } catch {
        // ignore parse error
      }
    });

    es.addEventListener('order_updated', () => refreshAll());
    es.addEventListener('order_verified', () => refreshAll());
    es.addEventListener('data_changed', () => refreshAll());
    es.addEventListener('settings_updated', (event) => {
      try {
        setSettings(JSON.parse(event.data));
      } catch {
        refreshAll();
      }
    });
    es.addEventListener('notifications_read', () => {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    });

    return () => es.close();
  }, [verifyToken, isHotelPortal, refreshAll, pushToast]);

  // Close notification dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (isHotelPortal) {
    return <HotelPortalSite />;
  }

  if (verifyToken) {
    return (
      <VerifyPage
        token={verifyToken}
        onBackHome={() => {
          window.history.pushState({}, '', '/');
          setVerifyToken(null);
          refreshAll();
        }}
      />
    );
  }

  const toggleLanguage = () => {
    const next = lang === 'en' ? 'mr' : 'en';
    setLang(next);
    localStorage.setItem('bakery_lang', next);
  };

  const navigate = (view, subTab) => {
    setActiveView(view);
    setSubTabHint(subTab);
    setNavNonce((n) => n + 1);
    setMobileMenuOpen(false);
  };

  const handleQuickAccept = async (orderId) => {
    try {
      await api.updateOrderStatus(orderId, { status: 'accepted' });
      await refreshAll();
      pushToast('Order accepted!');
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const markAllRead = async () => {
    await api.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  const navItems = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'orders', label: t.nav.orders, icon: ClipboardList, badge: pendingOrdersCount },
    { id: 'graphs', label: t.nav.graphs, icon: BarChart3 },
    { id: 'eod', label: t.nav.eod, icon: CalendarCheck },
    { id: 'pos', label: t.nav.pos, icon: ShoppingBag },
    { id: 'history', label: t.nav.history, icon: History },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  return (
    <div className="min-h-screen flex bg-cream-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-espresso-900 text-cream-100 shrink-0 sticky top-0 h-screen no-print">
        <div className="p-6 flex items-center gap-3 border-b border-white/10">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-crust-400 to-crust-600 text-espresso-900 flex items-center justify-center shadow-lg shrink-0">
            <Croissant className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-lg text-white truncate">
              {lang === 'mr' ? settings.bakeryMarathiName || t.brand : settings.bakeryName || t.brand}
            </h1>
            <p className="text-[11px] text-cream-200/70 truncate">{t.tagline}</p>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                  active
                    ? 'bg-crust-500 text-white shadow-md'
                    : 'text-cream-200/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-espresso-900 text-[11px] font-bold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="w-full py-2.5 px-3 rounded-xl bg-crust-500 hover:bg-crust-600 text-white text-sm font-bold flex items-center justify-center gap-2 transition shadow-md"
          >
            <Share2 className="w-4 h-4" /> Hotel Website Link
          </button>
          <button
            type="button"
            onClick={() => setScannerModalOpen(true)}
            className="w-full py-2.5 px-3 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition shadow-md"
          >
            <ScanLine className="w-4 h-4" /> {t.dashboard.scanQr}
          </button>
          <p className="text-[11px] text-cream-200/50 text-center pt-1">
            Ladi Rate: ₹{settings.defaultLadiRate || 14} / ladi
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-espresso-900/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-espresso-900 text-cream-100 flex flex-col h-full p-4">
            <div className="flex items-center justify-between pb-4 mb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <Croissant className="w-6 h-6 text-crust-400" />
                <span className="font-display font-bold text-lg text-white">{settings.bakeryName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="space-y-1.5 flex-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                      active ? 'bg-crust-500 text-white' : 'text-cream-200/80 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.badge > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-400 text-espresso-900 text-xs font-bold">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="space-y-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShareModalOpen(true);
                }}
                className="w-full py-2.5 rounded-xl bg-crust-500 text-white text-sm font-bold flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" /> Hotel Website Link
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setScannerModalOpen(true);
                }}
                className="w-full py-2.5 rounded-xl bg-sage-600 text-white text-sm font-bold flex items-center justify-center gap-2"
              >
                <ScanLine className="w-4 h-4" /> {t.dashboard.scanQr}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-cream-50/90 backdrop-blur-md border-b border-cream-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-cream-200 text-espresso-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-semibold text-sm text-espresso-800 hidden sm:inline">
              {navItems.find((n) => n.id === activeView)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Switcher EN / मराठी */}
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-cream-300 hover:bg-cream-100 text-xs font-bold text-espresso-800 transition"
              title="Switch English / Marathi"
            >
              <Languages className="w-3.5 h-3.5 text-crust-600" />
              {lang === 'en' ? 'मराठी' : 'English'}
            </button>

            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-crust-500 hover:bg-crust-600 text-xs font-bold text-white transition"
            >
              <Share2 className="w-3.5 h-3.5" /> Share /hotel
            </button>

            <button
              type="button"
              onClick={() => setScannerModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sage-50 border border-sage-600/30 hover:bg-sage-100 text-xs font-bold text-sage-700 transition"
            >
              <ScanLine className="w-3.5 h-3.5" /> Scan QR
            </button>

            {/* Owner Real-time Notification Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-xl bg-white border border-cream-300 hover:bg-cream-100 text-espresso-900 transition"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-cream-300 shadow-2xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-cream-200 flex items-center justify-between bg-cream-100">
                    <span className="font-bold text-sm text-espresso-900">
                      {t.common.notifications} ({unreadCount})
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-semibold text-crust-600 hover:underline"
                      >
                        {t.common.markAllRead}
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-cream-100">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-espresso-700/60">{t.common.noData}</p>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <div
                          key={n.id}
                          className={`p-3.5 text-xs ${n.read ? 'bg-white' : 'bg-cream-100/70'}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-bold text-espresso-900">{n.title}</p>
                            <span className="text-[10px] text-espresso-700/50 shrink-0">
                              {formatDateTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-espresso-700/80 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {loading ? (
            <div className="py-24 text-center text-espresso-700/60 space-y-2">
              <Croissant className="w-10 h-10 mx-auto text-crust-500 animate-bounce" />
              <p className="font-semibold text-sm">{t.common.loading}</p>
            </div>
          ) : (
            <>
              {activeView === 'dashboard' && (
                <DashboardView
                  t={t}
                  orders={orders}
                  bills={bills}
                  notifications={notifications}
                  settings={settings}
                  onNavigate={navigate}
                  onAcceptOrder={handleQuickAccept}
                  onOpenScanner={() => setScannerModalOpen(true)}
                />
              )}
              {activeView === 'orders' && (
                <HotelOrdersView
                  key={`orders-${navNonce}`}
                  t={t}
                  hotels={hotels}
                  orders={orders}
                  settings={settings}
                  networkInfo={networkInfo}
                  initialSubTab={subTabHint || 'owner'}
                  onRefresh={refreshAll}
                  onToast={pushToast}
                />
              )}
              {activeView === 'graphs' && <HotelGraphsView t={t} hotels={hotels} />}
              {activeView === 'eod' && (
                <EodSettlementView
                  t={t}
                  settings={settings}
                  onRefresh={refreshAll}
                  onToast={pushToast}
                />
              )}
              {activeView === 'pos' && (
                <CustomerPosView
                  t={t}
                  products={products}
                  settings={settings}
                  onRefresh={refreshAll}
                  onToast={pushToast}
                />
              )}
              {activeView === 'history' && (
                <HistoryView
                  key={`history-${navNonce}`}
                  t={t}
                  hotels={hotels}
                  orders={orders}
                  bills={bills}
                  settlements={settlements}
                  notifications={notifications}
                  initialSubTab={subTabHint || 'orders'}
                />
              )}
              {activeView === 'settings' && (
                <SettingsDbView
                  settings={settings}
                  hotels={hotels}
                  onRefresh={refreshAll}
                  onToast={pushToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Global QR Scanner Modal */}
      {scannerModalOpen && (
        <QrScannerPanel
          orders={orders}
          onClose={() => setScannerModalOpen(false)}
          onVerified={async () => {
            await refreshAll();
          }}
        />
      )}

      {/* Share Hotel Website & Multi-Phone Modal */}
      {shareModalOpen && (
        <SharePortalModal settings={settings} onClose={() => setShareModalOpen(false)} />
      )}

      {/* Floating Toasts */}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none no-print">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto p-3.5 rounded-2xl shadow-xl border text-sm font-medium flex items-start gap-2.5 transition-all ${
              toast.type === 'error'
                ? 'bg-red-700 text-white border-red-800'
                : toast.type === 'info'
                ? 'bg-espresso-900 text-cream-100 border-espresso-700'
                : 'bg-sage-700 text-white border-sage-600'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="leading-snug">{toast.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
