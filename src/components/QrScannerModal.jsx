import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CheckCircle2, Keyboard, X, AlertCircle } from 'lucide-react';
import { api } from '../api';
import { formatINR } from '../utils/qr';

export default function QrScannerPanel({ orders = [], onVerified, onClose, inline = false }) {
  const [mode, setMode] = useState('manual'); // 'camera' | 'manual'
  const [tokenInput, setTokenInput] = useState('');
  const [status, setStatus] = useState({ type: '', text: '', order: null });
  const [loading, setLoading] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const scannerRef = useRef(null);
  const readerId = useRef(`qr-reader-${Math.floor(Math.random() * 100000)}`);

  const pendingScanOrders = orders.filter((o) => o.status === 'delivered' || o.status === 'accepted');

  const stopCamera = async () => {
    try {
      if (scannerRef.current && scannerRef.current.isScanning) {
        await scannerRef.current.stop();
        await scannerRef.current.clear();
      }
    } catch {
      // ignore cleanup error
    }
    scannerRef.current = null;
  };

  useEffect(() => {
    if (mode !== 'camera') {
      stopCamera();
      return;
    }

    let mounted = true;
    setCameraError('');
    const html5QrCode = new Html5Qrcode(readerId.current);
    scannerRef.current = html5QrCode;

    html5QrCode
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          if (!mounted) return;
          await stopCamera();
          setMode('manual');
          await verifyCode(decodedText);
        },
        () => {}
      )
      .catch((err) => {
        if (!mounted) return;
        setCameraError(
          err?.message ||
            'Camera unavailable on this device. Use manual token entry or click an order below to verify.'
        );
      });

    return () => {
      mounted = false;
      stopCamera();
    };
  }, [mode]);

  const verifyCode = async (rawToken) => {
    const clean = (rawToken || '').trim();
    if (!clean) return;
    setLoading(true);
    setStatus({ type: '', text: '', order: null });
    try {
      const res = await api.verifyByToken(clean);
      setStatus({
        type: 'success',
        text: res.alreadyVerified
          ? `Order ${res.order.id} was already verified earlier.`
          : `Delivery Verified! Owner notified for ${res.order.hotelName} (${res.order.ladiQty} ladi).`,
        order: res.order,
      });
      setTokenInput('');
      onVerified?.(res.order);
    } catch (err) {
      setStatus({ type: 'error', text: err.message, order: null });
    } finally {
      setLoading(false);
    }
  };

  const content = (
    <div className={inline ? 'space-y-5' : 'space-y-5'}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-bold text-espresso-900">
            Scan Delivery Verification QR
          </h3>
          <p className="text-xs text-espresso-700/70 mt-0.5">
            Scanning confirms the delivery and instantly alerts the bakery owner with sound + notification.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-2 rounded-xl hover:bg-cream-200 text-espresso-700"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="flex gap-2 p-1 bg-cream-100 rounded-xl border border-cream-200 w-fit">
        <button
          type="button"
          onClick={() => setMode('camera')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
            mode === 'camera' ? 'bg-white text-crust-600 shadow-sm' : 'text-espresso-700'
          }`}
        >
          <Camera className="w-4 h-4" /> Camera Scanner
        </button>
        <button
          type="button"
          onClick={() => setMode('manual')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
            mode === 'manual' ? 'bg-white text-crust-600 shadow-sm' : 'text-espresso-700'
          }`}
        >
          <Keyboard className="w-4 h-4" /> Token / Quick Verify
        </button>
      </div>

      {mode === 'camera' && (
        <div className="rounded-2xl border-2 border-dashed border-cream-300 bg-cream-100/60 p-4 flex flex-col items-center">
          <div id={readerId.current} className="w-full max-w-sm rounded-xl overflow-hidden" />
          {cameraError && (
            <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2 max-w-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
          )}
        </div>
      )}

      {mode === 'manual' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyCode(tokenInput);
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              className="input-bakery flex-1 font-mono"
              placeholder="Enter QR Token, Order ID (ORD-...) or Verification URL"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
            />
            <button type="submit" disabled={loading || !tokenInput.trim()} className="btn-success shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              {loading ? 'Verifying...' : 'Verify Scan'}
            </button>
          </form>

          {pendingScanOrders.length > 0 && (
            <div className="border-t border-cream-200 pt-4">
              <p className="text-xs font-semibold text-espresso-700 uppercase tracking-wider mb-2.5">
                Quick Simulate Scan (Waiting Deliveries)
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {pendingScanOrders.slice(0, 6).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    disabled={loading}
                    onClick={() => verifyCode(o.qrToken)}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-cream-300 bg-cream-50 hover:bg-sage-50 hover:border-sage-600/40 text-left transition"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-espresso-900 truncate">{o.hotelName}</p>
                      <p className="text-xs text-espresso-700/70">
                        {o.ladiQty} ladi · {formatINR(o.totalAmount)} · <span className="font-mono">{o.qrToken}</span>
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-sage-700 bg-sage-100 px-2.5 py-1 rounded-lg">
                      Scan ✓
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {status.text && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 ${
            status.type === 'success'
              ? 'bg-sage-50 border-sage-600/30 text-sage-700'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <div className="text-sm">
            <p className="font-semibold">{status.text}</p>
            {status.order && (
              <p className="text-xs mt-1 opacity-85">
                Order {status.order.id} · {status.order.hotelName} · {status.order.ladiQty} ladi ·{' '}
                {formatINR(status.order.totalAmount)}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (inline) {
    return <div className="card-bakery p-5 sm:p-6">{content}</div>;
  }

  return (
    <div className="fixed inset-0 z-50 bg-espresso-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-cream-300 shadow-2xl w-full max-w-xl p-6 max-h-[90vh] overflow-y-auto">
        {content}
      </div>
    </div>
  );
}
