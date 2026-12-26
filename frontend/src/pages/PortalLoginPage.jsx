import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Shield,
  Bike,
  UtensilsCrossed,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// Configuration for the 3 private owner-only portals
const PORTAL_CONFIG = {
  admin: {
    title: 'Admin Governance Portal',
    subtitle: 'Restricted to the FoodSwift platform owner only.',
    badge: 'Owner Only • Admin Access',
    dashboardPath: '/admin',
    placeholderEmail: 'admin@foodswift.com',
    icon: Shield,
    iconBg: 'bg-purple-600',
    badgeClass: 'bg-purple-100 text-purple-700 border-purple-200',
    buttonClass: 'bg-purple-600 hover:bg-purple-700',
    ringClass: 'focus:border-purple-500',
  },
  delivery: {
    title: 'Delivery Rider Login',
    subtitle: 'Restricted to authorized FoodSwift delivery fleet access.',
    badge: 'Owner Only • Rider Access',
    dashboardPath: '/delivery',
    placeholderEmail: 'delivery@foodswift.com',
    icon: Bike,
    iconBg: 'bg-emerald-600',
    badgeClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    buttonClass: 'bg-emerald-600 hover:bg-emerald-700',
    ringClass: 'focus:border-emerald-500',
  },
  restaurant: {
    title: 'Restaurant Kitchen Portal',
    subtitle: 'Restricted to authorized FoodSwift kitchen management.',
    badge: 'Owner Only • Kitchen Access',
    dashboardPath: '/partner',
    placeholderEmail: 'partner@foodswift.com',
    icon: UtensilsCrossed,
    iconBg: 'bg-brand-600',
    badgeClass: 'bg-orange-100 text-brand-700 border-orange-200',
    buttonClass: 'bg-brand-600 hover:bg-brand-700',
    ringClass: 'focus:border-brand-500',
  },
};

export default function PortalLoginPage({ role }) {
  const navigate = useNavigate();
  const { user, portalLogin } = useAuth();

  const config = PORTAL_CONFIG[role] || PORTAL_CONFIG.admin;
  const PortalIcon = config.icon;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // If already logged in with this exact portal role, go straight to its dashboard
  useEffect(() => {
    if (user && user.role === role) {
      navigate(config.dashboardPath, { replace: true });
    }
  }, [user, role, config.dashboardPath, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      await portalLogin(role, email, password);
      navigate(config.dashboardPath, { replace: true });
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          err.message ||
          'Access denied. Invalid credentials for this portal.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 bg-slate-50 flex flex-col justify-center items-center">
      {/* Header icon + brand */}
      <div className="text-center mb-6 space-y-2">
        <div className={`w-14 h-14 rounded-2xl ${config.iconBg} flex items-center justify-center text-white shadow-lg mx-auto`}>
          <PortalIcon className="w-7 h-7" />
        </div>
        <h1 className="font-black text-2xl text-slate-900 tracking-tight">
          FOOD<span className="text-brand-600">SWIFT</span>
        </h1>
        <span className={`inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${config.badgeClass}`}>
          {config.badge}
        </span>
      </div>

      {/* Private Login Card (No public registration) */}
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-xl border border-slate-200/80 space-y-6">
        <div>
          <h2 className="font-black text-xl text-slate-900 tracking-tight">
            {config.title}
          </h2>
          <p className="text-xs text-slate-500 mt-1">{config.subtitle}</p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Owner Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="email"
                required
                autoComplete="email"
                placeholder={config.placeholderEmail}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full bg-slate-50 text-xs pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none ${config.ringClass}`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full bg-slate-50 text-xs pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none ${config.ringClass}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full ${config.buttonClass} text-white font-black py-3.5 rounded-2xl shadow-lg transition-all text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-2`}
          >
            <span>{loading ? 'Verifying...' : 'Sign In to Portal'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 text-center space-y-2">
          <p className="text-[11px] text-slate-400">
            Public sign-up is disabled for this portal. Only the owner can sign in.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center space-x-1 text-xs font-semibold text-slate-600 hover:text-brand-600 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Customer Login</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
