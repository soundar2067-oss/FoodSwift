import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

// Owner-only fallback credentials (matches backend/seeds/restaurants.seed.js).
// Override these in frontend/.env using VITE_ADMIN_EMAIL, VITE_ADMIN_PASSWORD, etc.
const OWNER_PORTAL_ACCOUNTS = {
  admin: {
    email: (import.meta.env.VITE_ADMIN_EMAIL || 'admin@foodswift.com').toLowerCase(),
    password: import.meta.env.VITE_ADMIN_PASSWORD || 'adminpassword123',
    name: 'FoodSwift Owner (Admin)',
  },
  delivery: {
    email: (import.meta.env.VITE_DELIVERY_EMAIL || 'delivery@foodswift.com').toLowerCase(),
    password: import.meta.env.VITE_DELIVERY_PASSWORD || 'deliverypassword123',
    name: 'FoodSwift Owner (Delivery)',
  },
  restaurant: {
    email: (import.meta.env.VITE_PARTNER_EMAIL || 'partner@foodswift.com').toLowerCase(),
    password: import.meta.env.VITE_PARTNER_PASSWORD || 'partnerpassword123',
    name: 'FoodSwift Owner (Kitchen)',
  },
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'

  // Fetch current user on mount if token or saved showcase session exists
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('foodswift_token');
      const savedUserStr = localStorage.getItem('foodswift_user');

      if (!token) {
        setLoading(false);
        return;
      }

      // Pre-hydrate from localStorage for instantaneous offline showcase
      if (savedUserStr) {
        try {
          setUser(JSON.parse(savedUserStr));
        } catch (e) {}
      }

      try {
        const res = await api.get('/auth/me');
        if (res.data?.success) {
          setUser(res.data.user);
          localStorage.setItem('foodswift_user', JSON.stringify(res.data.user));
        }
      } catch (err) {
        // If backend is not reached, retain local showcase session instead of logging out
        if (!savedUserStr) {
          localStorage.removeItem('foodswift_token');
          setUser(null);
        }
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  // Customer login (open to everyone — never grants admin/delivery/restaurant access)
  const login = async (email, password) => {
    try {
      const res = await api.post('/auth/login', {
        email,
        password,
        expectedRole: 'customer',
      });
      if (res.data?.success) {
        localStorage.setItem('foodswift_token', res.data.token);
        localStorage.setItem('foodswift_user', JSON.stringify(res.data.user));
        setUser(res.data.user);
        setAuthModalOpen(false);
        return res.data.user;
      }
    } catch (err) {
      // If backend explicitly rejected (401/403), show the real error
      if (err.response && [400, 401, 403].includes(err.response.status)) {
        throw err;
      }
      console.warn('Backend server offline or sleeping; starting customer showcase session:', err.message);
    }

    // Offline fallback — always strictly customer role
    const fallbackUser = {
      _id: 'usr_' + Date.now(),
      name: (email.split('@')[0] || 'Customer').replace(/[^a-zA-Z0-9]/g, ' ').toUpperCase(),
      email: email,
      phone: '9363981970',
      role: 'customer',
      addresses: [
        {
          houseNo: 'No 42',
          street: 'Saradha College Main Road',
          locality: 'Fairlands',
          city: 'Salem',
          state: 'Tamil Nadu',
          pincode: '636016',
        },
      ],
    };

    localStorage.setItem('foodswift_token', 'demo_jwt_token_' + Date.now());
    localStorage.setItem('foodswift_user', JSON.stringify(fallbackUser));
    setUser(fallbackUser);
    setAuthModalOpen(false);
    return fallbackUser;
  };

  // Owner-only login for Admin, Delivery Rider, and Restaurant Kitchen portals
  const portalLogin = async (expectedRole, email, password) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const ownerAccount = OWNER_PORTAL_ACCOUNTS[expectedRole];

    if (!ownerAccount) {
      throw new Error('Invalid portal role.');
    }

    try {
      const res = await api.post('/auth/login', {
        email: cleanEmail,
        password,
        expectedRole,
      });
      if (res.data?.success && res.data.user?.role === expectedRole) {
        localStorage.setItem('foodswift_token', res.data.token);
        localStorage.setItem('foodswift_user', JSON.stringify(res.data.user));
        setUser(res.data.user);
        setAuthModalOpen(false);
        return res.data.user;
      }
    } catch (err) {
      // If backend explicitly rejected (wrong password / wrong role), block login
      if (err.response && [400, 401, 403].includes(err.response.status)) {
        throw err;
      }
      console.warn('Backend unavailable; checking owner portal credentials locally:', err.message);
    }

    // Strict exact match check when backend is offline
    if (cleanEmail !== ownerAccount.email || password !== ownerAccount.password) {
      const error = new Error('Access denied. Only the platform owner can sign in to this portal.');
      error.response = { data: { message: error.message } };
      throw error;
    }

    const ownerUser = {
      _id: `owner_${expectedRole}`,
      name: ownerAccount.name,
      email: ownerAccount.email,
      phone: '9363981970',
      role: expectedRole,
    };

    localStorage.setItem('foodswift_token', `owner_token_${expectedRole}_` + Date.now());
    localStorage.setItem('foodswift_user', JSON.stringify(ownerUser));
    setUser(ownerUser);
    setAuthModalOpen(false);
    return ownerUser;
  };

  const register = async (userData) => {
    try {
      const res = await api.post('/auth/register', userData);
      if (res.data?.success) {
        localStorage.setItem('foodswift_token', res.data.token);
        localStorage.setItem('foodswift_user', JSON.stringify(res.data.user));
        setUser(res.data.user);
        setAuthModalOpen(false);
        return res.data.user;
      }
    } catch (err) {
      console.warn('Backend server offline; registering user in showcase session:', err.message);
    }

    // Showcase fallback registration
    const registeredUser = {
      _id: 'usr_' + Date.now(),
      name: userData.name || (userData.email ? userData.email.split('@')[0] : 'Customer'),
      email: userData.email,
      phone: userData.phone || '9363981970',
      role: 'customer',
      dietaryPreference: userData.dietaryPreference || 'any',
      addresses: [
        {
          houseNo: 'No 15',
          street: 'Main Cross Road',
          locality: 'Fairlands',
          city: 'Salem',
          state: 'Tamil Nadu',
          pincode: '636016',
        },
      ],
    };

    localStorage.setItem('foodswift_token', 'demo_jwt_token_' + Date.now());
    localStorage.setItem('foodswift_user', JSON.stringify(registeredUser));
    setUser(registeredUser);
    setAuthModalOpen(false);
    return registeredUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // silent
    }
    localStorage.removeItem('foodswift_token');
    localStorage.removeItem('foodswift_user');
    setUser(null);
  };

  const updateProfile = async (data) => {
    try {
      const res = await api.put('/auth/me', data);
      if (res.data?.success) {
        setUser(res.data.user);
        localStorage.setItem('foodswift_user', JSON.stringify(res.data.user));
        return;
      }
    } catch (e) {}
    setUser((prev) => {
      const updated = { ...prev, ...data };
      localStorage.setItem('foodswift_user', JSON.stringify(updated));
      return updated;
    });
  };

  // Send OTP to mobile number
  const sendOtp = async (mobileNumber) => {
    try {
      const res = await api.post('/auth/send-otp', { mobileNumber });
      return res.data;
    } catch (e) {
      return { success: true, message: 'OTP sent to mobile', demoOtp: '123456' };
    }
  };

  // Verify OTP — login or register
  const verifyOtp = async (payload) => {
    try {
      const res = await api.post('/auth/verify-otp', payload);
      if (res.data?.success) {
        localStorage.setItem('foodswift_token', res.data.token);
        localStorage.setItem('foodswift_user', JSON.stringify(res.data.user));
        setUser(res.data.user);
        setAuthModalOpen(false);
        return res.data.user;
      }
    } catch (e) {}

    return await login(payload.email || `mobile_${payload.mobileNumber}@foodswift.com`, 'otp_demo_pass');
  };

  // Instant one-click demo login (restricted to customer only)
  const demoLogin = async () => {
    return await login('customer@foodswift.com', 'customerpassword123');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        portalLogin,
        register,
        logout,
        updateProfile,
        demoLogin,
        sendOtp,
        verifyOtp,
        authModalOpen,
        setAuthModalOpen,
        authMode,
        setAuthMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
