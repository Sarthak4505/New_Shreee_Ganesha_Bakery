import React, { useEffect, useState } from 'react';
import { CheckCircle2, Croissant, AlertCircle, ArrowLeft } from 'lucide-react';
import { api } from '../api';
import { formatINR } from '../utils/qr';

export default function VerifyPage({ token, onBackHome }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api
      .getOrderByToken(token)
      .then((data) => {
        setOrder(data);
        if (data.status === 'verified') setDone(true);
      })
      .catch((err) => setError(err.message));
  }, [token]);

  const confirmDelivery = async () => {
    setVerifying(true);
    setError('');
    try {
      const res = await api.verifyByToken(token);
      setOrder(res.order);
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-cream-50">
      <div className="card-bakery max-w-md w-full p-7 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-crust-500 text-white flex items-center justify-center mx-auto shadow-warm">
          <Croissant className="w-7 h-7" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-espresso-900">
            New Shree Ganesha Bakery
          </h1>
          <p className="text-sm text-espresso-700/70">Delivery QR Verification</p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {order && (
          <div className="p-4 rounded-2xl bg-cream-100 border border-cream-300 text-left space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-espresso-700/70">Order ID</span>
              <span className="font-mono font-semibold">{order.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-espresso-700/70">Hotel</span>
              <span className="font-bold text-espresso-900">{order.hotelName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-espresso-700/70">Ladi Quantity</span>
              <span className="font-bold text-crust-600">{order.ladiQty} ladi</span>
            </div>
            <div className="flex justify-between">
              <span className="text-espresso-700/70">Rate × Qty</span>
              <span className="font-bold">
                ₹{order.ratePerLadi} × {order.ladiQty} = {formatINR(order.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-espresso-700/70">Date / Slot</span>
              <span>{order.deliveryDate}</span>
            </div>
          </div>
        )}

        {done ? (
          <div className="p-5 rounded-2xl bg-sage-50 border border-sage-600/30 text-sage-700 space-y-1.5">
            <CheckCircle2 className="w-10 h-10 mx-auto" />
            <p className="font-bold text-base">Delivery Verified & Owner Notified!</p>
            <p className="text-xs opacity-80">Thank you for confirming your ladi pav delivery.</p>
          </div>
        ) : (
          order && (
            <button
              type="button"
              onClick={confirmDelivery}
              disabled={verifying}
              className="btn-success w-full py-3.5 text-base"
            >
              <CheckCircle2 className="w-5 h-5" />
              {verifying ? 'Sending Notification...' : 'Confirm Delivery Received'}
            </button>
          )
        )}

        <button type="button" onClick={onBackHome} className="btn-secondary w-full">
          <ArrowLeft className="w-4 h-4" /> Open Bakery Dashboard
        </button>
      </div>
    </div>
  );
}
