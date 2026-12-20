import React, { useEffect, useState } from 'react';
import { Download, Copy, Check } from 'lucide-react';
import { generateQrDataUrl } from '../utils/qr';

export default function QrCodeDisplay({
  value,
  size = 240,
  label,
  sublabel,
  downloadName = 'bakery-qr.png',
  showActions = true,
}) {
  const [dataUrl, setDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    if (!value) return;
    generateQrDataUrl(value, size * 2).then((url) => {
      if (active) setDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [value, size]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = downloadName;
    a.click();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex flex-col items-center">
      <div className="p-3 bg-white rounded-2xl border-2 border-cream-300 shadow-warm-sm inline-block">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={label || 'QR Code'}
            style={{ width: size, height: size }}
            className="rounded-lg block"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="rounded-lg bg-cream-100 animate-pulse flex items-center justify-center text-xs text-espresso-700/60"
          >
            Generating QR...
          </div>
        )}
      </div>
      {label && <p className="mt-3 font-bold text-espresso-900 text-center">{label}</p>}
      {sublabel && <p className="text-xs text-espresso-700/70 text-center mt-0.5">{sublabel}</p>}
      {showActions && dataUrl && (
        <div className="flex items-center gap-2 mt-3 no-print">
          <button type="button" onClick={handleDownload} className="btn-secondary py-1.5 px-3 text-xs">
            <Download className="w-3.5 h-3.5" /> Save PNG
          </button>
          <button type="button" onClick={handleCopy} className="btn-secondary py-1.5 px-3 text-xs">
            {copied ? <Check className="w-3.5 h-3.5 text-sage-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>
        </div>
      )}
    </div>
  );
}
