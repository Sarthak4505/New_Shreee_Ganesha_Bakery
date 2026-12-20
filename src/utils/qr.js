import QRCode from 'qrcode';

export async function generateQrDataUrl(text, size = 280) {
  return QRCode.toDataURL(text, {
    width: size,
    margin: 2,
    color: {
      dark: '#26150E',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });
}

export function buildUpiUri({ upiId, payeeName, amount, note }) {
  const params = new URLSearchParams({
    pa: upiId || 'newshreeganeshabakery@upi',
    pn: payeeName || 'New Shree Ganesha Bakery',
    am: Number(amount || 0).toFixed(2),
    cu: 'INR',
    tn: note || 'Bakery Payment',
  });
  return `upi://pay?${params.toString()}`;
}

export function buildDeliveryVerifyUrl(qrToken, publicBaseUrl) {
  const base = publicBaseUrl || window.location.origin;
  return `${base}/verify/${encodeURIComponent(qrToken)}`;
}

export function formatINR(num) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(Number(num) || 0);
}

export function getTodayDate() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function exportToCsv(filename, rows) {
  if (!rows || !rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((r) =>
      headers
        .map((h) => {
          const val = r[h] ?? '';
          const escaped = String(val).replace(/"/g, '""');
          return `"${escaped}"`;
        })
        .join(',')
    ),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
