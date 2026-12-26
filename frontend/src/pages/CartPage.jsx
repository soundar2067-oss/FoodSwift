import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Tag,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  ChevronLeft,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function CartPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    cart,
    itemCount,
    updateQuantity,
    removeItem,
    clearCart,
    applyCoupon,
    setTip,
  } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState(null);

  // Apply a promo code
  const handleApplyCoupon = async (codeToApply) => {
    const code = codeToApply || couponInput;
    if (!code) return;
    const res = await applyCoupon(code);
    setCouponMsg(res);
    if (res?.success) setCouponInput('');
  };

  // If cart is completely empty, show empty state
  if (itemCount === 0 || !cart.items || cart.items.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center space-y-5">
        <div className="w-24 h-24 bg-orange-50 rounded-full flex items-center justify-center mx-auto">
          <ShoppingBag className="w-12 h-12 text-brand-500" />
        </div>
        <h2 className="text-2xl font-black text-slate-900">Your cart is empty!</h2>
        <p className="text-sm text-slate-500">
          Looks like you haven't added anything yet. Explore Salem restaurants and add your favorites.
        </p>
        <Link
          to="/restaurants"
          className="inline-block bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm uppercase px-8 py-3 rounded-full shadow-lg transition-colors"
        >
          Browse Salem Restaurants
        </Link>
      </div>
    );
  }

  // Dynamically compute and verify totals
  const calculatedSubtotal = (cart.items || []).reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
    0
  );
  const subtotal = calculatedSubtotal > 0 ? calculatedSubtotal : (Number(cart.subtotal) || 0);
  const deliveryFee = subtotal === 0 ? 0 : (subtotal > 500 ? 0 : (Number(cart.deliveryFee) || 35));
  const platformFee = subtotal === 0 ? 0 : (Number(cart.platformFee) || 5);
  const tax = subtotal === 0 ? 0 : Math.round(subtotal * 0.05);
  const discount = Number(cart.discount) || 0;
  const tip = Number(cart.tip) || 0;
  const finalTotal = subtotal === 0 ? 0 : Math.max(0, subtotal + deliveryFee + platformFee + tax - discount + tip);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 min-h-screen">

      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Your Cart</h1>
            <p className="text-xs text-slate-500">
              {itemCount} {itemCount === 1 ? 'item' : 'items'} from {cart.restaurant?.name || 'FoodSwift'}
            </p>
          </div>
        </div>
        <button
          onClick={clearCart}
          className="text-xs font-bold text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-3 py-1.5 rounded-xl transition-colors cursor-pointer border border-rose-200"
        >
          Clear Cart
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Left: Cart Items ─────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-4">

          {/* Restaurant Info Banner */}
          {cart.restaurant && (
            <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">{cart.restaurant.name}</h3>
                <p className="text-xs text-slate-500">{cart.restaurant.locality || 'Salem'}, Tamil Nadu</p>
              </div>
              <Link
                to={`/restaurant/${cart.restaurant._id || ''}`}
                className="text-xs font-bold text-brand-600 hover:text-brand-700 bg-white border border-orange-200 px-3 py-1.5 rounded-xl"
              >
                Add More Items
              </Link>
            </div>
          )}

          {/* Items List */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            {cart.items.map((item, idx) => {
              const itemUnitPrice = Number(item.price) || 0;
              const itemTotalPrice = itemUnitPrice * (Number(item.quantity) || 1);

              return (
                <div
                  key={item._id || item.foodItem}
                  className={`flex items-center justify-between p-4 ${
                    idx !== cart.items.length - 1 ? 'border-b border-slate-100' : ''
                  }`}
                >
                  {/* Left: Item info */}
                  <div className="flex items-center space-x-3 flex-1 min-w-0">
                    {/* Veg / Non-Veg dot */}
                    <div
                      className={`w-5 h-5 flex-shrink-0 rounded border-2 flex items-center justify-center ${
                        item.isVeg ? 'border-emerald-600' : 'border-rose-600'
                      }`}
                    >
                      <div
                        className={`w-2.5 h-2.5 rounded-full ${
                          item.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                        }`}
                      />
                    </div>

                    {/* Food image (if available) */}
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-14 h-14 rounded-xl object-cover flex-shrink-0 border border-slate-100"
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                    )}

                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-sm truncate">{item.name}</p>
                      {item.portionSize && item.portionSize !== 'Standard' && (
                        <p className="text-[11px] text-slate-400">{item.portionSize}</p>
                      )}
                      <p className="text-sm font-extrabold text-slate-800 mt-0.5">
                        ₹{itemUnitPrice} <span className="text-xs text-slate-400 font-normal">× {item.quantity}</span>
                      </p>
                    </div>
                  </div>

                  {/* Right: Quantity controls + item total */}
                  <div className="flex items-center space-x-3 pl-3">
                    <div className="flex items-center bg-white border-2 border-brand-500 rounded-xl overflow-hidden">
                      <button
                        onClick={() => updateQuantity(item._id, item.quantity - 1)}
                        className="w-8 h-8 flex items-center justify-center text-brand-600 hover:bg-orange-50 transition-colors cursor-pointer"
                      >
                        {item.quantity === 1 ? <Trash2 className="w-3.5 h-3.5 text-rose-500" /> : <Minus className="w-3.5 h-3.5" />}
                      </button>
                      <span className="w-8 text-center text-sm font-extrabold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(item._id, item.quantity + 1)}
                        className="w-8 h-8 flex items-center justify-center text-brand-600 hover:bg-orange-50 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="font-extrabold text-slate-900 text-sm w-16 text-right">
                      ₹{itemTotalPrice}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Promo Code */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-3">
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center space-x-2">
              <Tag className="w-4 h-4 text-brand-500" />
              <span>Apply Promo Code</span>
            </h3>
            <div className="flex space-x-2">
              <input
                type="text"
                placeholder="e.g. WELCOME50, SALEM20"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                className="flex-1 bg-slate-50 text-xs uppercase font-bold px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500"
              />
              <button
                onClick={() => handleApplyCoupon()}
                className="bg-slate-900 hover:bg-slate-700 text-white font-bold text-xs px-4 rounded-xl cursor-pointer transition-colors"
              >
                Apply
              </button>
            </div>
            {/* Quick coupon chips */}
            <div className="flex flex-wrap gap-2">
              {['WELCOME50', 'SALEM20', 'FREEDELIVERY'].map((c) => (
                <button
                  key={c}
                  onClick={() => handleApplyCoupon(c)}
                  className="text-[11px] font-bold text-brand-600 bg-orange-50 border border-orange-200 hover:bg-orange-100 px-3 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  + {c}
                </button>
              ))}
            </div>
            {couponMsg && (
              <p className={`text-xs font-semibold flex items-center space-x-1 ${couponMsg.success ? 'text-emerald-600' : 'text-rose-600'}`}>
                {couponMsg.success && <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />}
                <span>{couponMsg.message}</span>
              </p>
            )}
          </div>

          {/* Delivery Tip */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-3">
            <h3 className="font-extrabold text-slate-800 text-sm">Tip Your Delivery Partner 🙏</h3>
            <div className="grid grid-cols-4 gap-2">
              {[0, 10, 20, 30].map((amount) => (
                <button
                  key={amount}
                  onClick={() => setTip(amount)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    cart.tip === amount
                      ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-400'
                  }`}
                >
                  {amount === 0 ? 'No Tip' : `₹${amount}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Right: Bill Summary + Checkout ───────────────────── */}
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-4 sticky top-24">
            <h3 className="font-extrabold text-slate-900 text-base border-b border-slate-100 pb-3">
              Bill Details
            </h3>

            <div className="space-y-2.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Item Subtotal</span>
                <span className="font-semibold text-slate-900">₹{subtotal}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Fee</span>
                <span className="font-semibold text-slate-900">
                  {deliveryFee === 0
                    ? <span className="text-emerald-600 font-bold">FREE</span>
                    : `₹${deliveryFee}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Platform Fee</span>
                <span className="font-semibold text-slate-900">₹{platformFee}</span>
              </div>
              <div className="flex justify-between">
                <span>GST Tax (5%)</span>
                <span className="font-semibold text-slate-900">₹{tax}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-bold">
                  <span>Promo Discount</span>
                  <span>-₹{discount}</span>
                </div>
              )}
              {tip > 0 && (
                <div className="flex justify-between text-slate-700">
                  <span>Delivery Tip</span>
                  <span>₹{tip}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold text-slate-900 pt-3 border-t border-slate-200">
                <span>Total To Pay</span>
                <span className="text-brand-600">₹{finalTotal}</span>
              </div>
            </div>

            {/* Proceed to Checkout Button */}
            <button
              onClick={() => navigate('/checkout')}
              className="w-full bg-gradient-to-r from-brand-600 to-orange-500 hover:from-brand-700 hover:to-orange-600 text-white font-black py-4 rounded-2xl shadow-xl shadow-brand-500/20 flex items-center justify-center space-x-2 transition-all cursor-pointer text-sm uppercase tracking-wide"
            >
              <span>Proceed to Checkout (₹{finalTotal})</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center space-x-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Safe &amp; Secure Salem Delivery</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
