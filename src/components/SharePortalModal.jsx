import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Globe, Share2, Smartphone, Wifi, X } from 'lucide-react';
import QrCodeDisplay from './QrCodeDisplay';

export default function SharePortalModal({ settings, onClose }) {
  const [net, setNet] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');
  const [customUrl, setCustomUrl] = useState('');

  useEffect(() => {
    fetch('/api/network-info')
      .then((r) => r.json())
      .then((data) => setNet(data))
      .catch(() => {});
  }, []);

  const baseOwnerUrl = customUrl.trim()
    ? customUrl.trim().replace(/\/+$/, '')
    : net?.ownerUrl || window.location.origin;
  const hotelUrl = `${baseOwnerUrl}/hotel`;

  const copyText = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // ignore
    }
  };

  const whatsappText = encodeURIComponent(
    `नमस्कार! *${settings.bakeryName}* ला ऑनलाइन लादी पाव व बेकरी ऑर्डर देण्यासाठी खालील लिंक उघडा:\n${hotelUrl}`
  );

  return (
    <div className="fixed inset-0 z-50 bg-espresso-900/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-cream-300 shadow-2xl max-w-2xl w-full p-6 max-h-[92vh] overflow-y-auto space-y-5 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-2 rounded-xl hover:bg-cream-200 text-espresso-700"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cream-200 text-crust-700 text-xs font-bold mb-2">
            <Share2 className="w-3.5 h-3.5" /> Multi-Phone & Hotel Website Links
          </span>
          <h2 className="font-display text-2xl font-bold text-espresso-900">
            Share {settings.bakeryName} Website
          </h2>
          <p className="text-xs text-espresso-700/75 mt-1">
            Use these links & QR codes to open the website on multiple phones — Hotels only see the simple order page (`/hotel`), while you see the full Owner Dashboard.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {/* Hotel Owner Ordering Site */}
          <div className="p-4 rounded-2xl bg-cream-100 border border-crust-400/40 space-y-3 text-center">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-crust-500 text-white text-[11px] font-bold">
              <Smartphone className="w-3 h-3" /> For Hotel Owners (Order Only)
            </span>
            <QrCodeDisplay
              value={hotelUrl}
              size={165}
              showActions={false}
              downloadName="hotel-order-portal-qr.png"
            />
            <div className="p-2 rounded-xl bg-white border border-cream-300 text-xs font-mono break-all text-espresso-900">
              {hotelUrl}
            </div>
            <div className="flex flex-wrap gap-1.5 justify-center">
              <button
                type="button"
                onClick={() => copyText(hotelUrl, 'hotel')}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                {copiedKey === 'hotel' ? <Check className="w-3.5 h-3.5 text-sage-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'hotel' ? 'Copied' : 'Copy'}
              </button>
              <a
                href={hotelUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-primary py-1.5 px-3 text-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open
              </a>
              <a
                href={`https://wa.me/?text=${whatsappText}`}
                target="_blank"
                rel="noreferrer"
                className="btn-success py-1.5 px-3 text-xs"
              >
                WhatsApp
              </a>
            </div>
          </div>

          {/* Owner Dashboard (Multiple Phones) */}
          <div className="p-4 rounded-2xl bg-sage-50 border border-sage-600/30 space-y-3 text-center">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-600 text-white text-[11px] font-bold">
              <Wifi className="w-3 h-3" /> For You (Owner Multi-Phone)
            </span>
            <QrCodeDisplay
              value={baseOwnerUrl}
              size={165}
              showActions={false}
              downloadName="owner-dashboard-qr.png"
            />
            <div className="p-2 rounded-xl bg-white border border-sage-600/25 text-xs font-mono break-all text-espresso-900">
              {baseOwnerUrl}
            </div>
            <div className="flex gap-1.5 justify-center">
              <button
                type="button"
                onClick={() => copyText(baseOwnerUrl, 'owner')}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                {copiedKey === 'owner' ? <Check className="w-3.5 h-3.5 text-sage-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'owner' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </div>

        {/* Public Internet Info */}
        <div className="p-4 rounded-2xl bg-espresso-900 text-cream-100 space-y-2 text-xs">
          <p className="font-bold flex items-center gap-2 text-crust-400">
            <Globe className="w-4 h-4" />
            {net?.isPublicHosted
              ? 'Live Online URL — Works on ANY phone & mobile data worldwide!'
              : 'Wi-Fi / Hotspot Mode (Same Network) + Online Deploy Ready'}
          </p>
          {!net?.isPublicHosted && (
            <p className="text-cream-200/80 leading-relaxed">
              Right now, any phone connected to the same Wi-Fi / Hotspot can immediately open{' '}
              <strong className="text-white">{hotelUrl}</strong>. To let hotels order from{' '}
              <strong>anywhere on 4G/5G mobile data</strong>, deploy this project using the included{' '}
              <code className="bg-white/10 px-1.5 py-0.5 rounded">render.yaml</code> file (Render + MongoDB Atlas free tier)!
            </p>
          )}
          <div className="pt-1 flex items-center gap-2">
            <input
              type="text"
              className="flex-1 rounded-lg bg-white/10 border border-white/20 px-3 py-1.5 text-xs text-white placeholder:text-cream-200/50"
              placeholder="Optional: Paste live public URL (https://...)"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
