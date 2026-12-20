const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getSettings: () => request('/settings'),
  updateSettings: (body) => request('/settings', { method: 'PUT', body: JSON.stringify(body) }),

  getHotels: () => request('/hotels'),
  createHotel: (body) => request('/hotels', { method: 'POST', body: JSON.stringify(body) }),
  updateHotel: (id, body) => request(`/hotels/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteHotel: (id) => request(`/hotels/${id}`, { method: 'DELETE' }),

  getOrders: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/orders${qs ? `?${qs}` : ''}`);
  },
  createOrder: (body) => request('/orders', { method: 'POST', body: JSON.stringify(body) }),
  updateOrderStatus: (id, body) =>
    request(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
  verifyOrder: (id) => request(`/orders/${id}/verify`, { method: 'POST' }),
  verifyByToken: (token) =>
    request('/orders/verify-token', { method: 'POST', body: JSON.stringify({ token }) }),
  getOrderByToken: (token) => request(`/orders/by-token/${encodeURIComponent(token)}`),
  deleteOrder: (id) => request(`/orders/${id}`, { method: 'DELETE' }),

  getHotelAnalytics: (hotelId = 'all', range = 'day') =>
    request(`/analytics/hotel-ladi?hotelId=${encodeURIComponent(hotelId)}&range=${encodeURIComponent(range)}`),

  getEod: (date, rate) => {
    const qs = new URLSearchParams();
    if (date) qs.set('date', date);
    if (rate) qs.set('rate', rate);
    return request(`/eod?${qs.toString()}`);
  },
  getEodHistory: () => request('/eod/history'),
  settleEod: (body) => request('/eod/settle', { method: 'POST', body: JSON.stringify(body) }),

  getProducts: () => request('/products'),
  createProduct: (body) => request('/products', { method: 'POST', body: JSON.stringify(body) }),
  updateProduct: (id, body) => request(`/products/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),

  getBills: (date) => request(`/bills${date ? `?date=${encodeURIComponent(date)}` : ''}`),
  createBill: (body) => request('/bills', { method: 'POST', body: JSON.stringify(body) }),

  getNotifications: () => request('/notifications'),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'POST' }),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),

  getDbStatus: () => request('/db/status'),
  testMongo: (uri) => request('/db/test-mongo', { method: 'POST', body: JSON.stringify({ uri }) }),
  connectMongo: (uri) => request('/db/connect-mongo', { method: 'POST', body: JSON.stringify({ uri }) }),
  useLocalDb: () => request('/db/use-local', { method: 'POST' }),
  syncToMongo: () => request('/db/sync-to-mongo', { method: 'POST' }),
  syncToLocal: () => request('/db/sync-to-local', { method: 'POST' }),
};
