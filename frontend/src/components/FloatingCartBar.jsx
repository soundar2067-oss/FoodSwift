import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function FloatingCartBar() {
  const { cart, itemCount, cartDrawerOpen, setCartDrawerOpen } = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  // Don't show on checkout, order tracking, admin or login pages
  const hiddenPaths = ['/checkout', '/login', '/register', '/admin', '/partner', '/delivery'];
  const isHidden = hiddenPaths.some((p) => location.pathname.startsWith(p));

  // On the /cart page itself, still hide the bar (they're already on the cart)
  if (itemCount === 0 || cartDrawerOpen || isHidden || location.pathname === '/cart') return null;

  const total = cart.subtotal || cart.finalTotal || 0;

  return (
    <div className="fixed bottom-16 md:bottom-6 left-0 right-0 z-40 px-4 pointer-events-none flex justify-center">
      <div className="pointer-events-auto w-full max-w-xl bg-gradient-to-r from-brand-600 via-brand-500 to-orange-500 text-white rounded-2xl shadow-2xl p-3.5 flex items-center justify-between border border-white/20 animate-in slide-in-from-bottom-5 duration-200">
        <div
          onClick={() => setCartDrawerOpen(true)}
          className="flex items-center space-x-3 cursor-pointer group flex-1"
        >
          <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-white group-hover:scale-105 transition-transform flex-shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-1.5">
              <span className="text-xs uppercase tracking-wider font-extrabold text-orange-100">
                {itemCount} {itemCount === 1 ? 'Item' : 'Items'} Added
              </span>
              <span className="text-white/40">•</span>
              <span className="text-xs text-white/90 truncate max-w-[140px] sm:max-w-[200px]">
                {cart.restaurant?.name || 'FoodSwift Cart'}
              </span>
            </div>
            <div className="font-black text-lg text-white leading-tight">
              ₹{total}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2 pl-3">
          <button
            onClick={() => setCartDrawerOpen(true)}
            className="text-xs font-bold text-white bg-white/15 hover:bg-white/25 px-3 py-2 rounded-xl transition-colors cursor-pointer"
          >
            View Cart
          </button>
          <button
            onClick={() => navigate('/checkout')}
            className="flex items-center space-x-1 bg-white hover:bg-orange-50 text-brand-600 font-extrabold text-xs px-4 py-2 rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer"
          >
            <span>Go to Cart</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
