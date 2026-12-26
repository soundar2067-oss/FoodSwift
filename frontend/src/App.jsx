import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LocationProvider } from './context/LocationContext';
import { CartProvider } from './context/CartContext';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import MobileBottomNav from './components/MobileBottomNav';
import CartDrawer from './components/CartDrawer';
import FloatingCartBar from './components/FloatingCartBar';
import LocationModal from './components/LocationModal';
import AuthModal from './components/AuthModal';
import ConflictModal from './components/ConflictModal';
import AIChatBot from './components/AIChatBot';
import { CustomerRoute, RoleRoute } from './components/ProtectedRoute';

import HomePage from './pages/HomePage';
import RestaurantListingPage from './pages/RestaurantListingPage';
import RestaurantDetailsPage from './pages/RestaurantDetailsPage';
import FoodSearchPage from './pages/FoodSearchPage';
import FoodsPage from './pages/FoodsPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderTrackingPage from './pages/OrderTrackingPage';
import UserAccountPage from './pages/UserAccountPage';
import RestaurantDashboard from './pages/RestaurantDashboard';
import DeliveryDashboard from './pages/DeliveryDashboard';
import AdminDashboard from './pages/AdminDashboard';
import AIChatbotPage from './pages/AIChatbotPage';
import LoginPage from './pages/LoginPage';
import PortalLoginPage from './pages/PortalLoginPage';


export default function App() {
  return (
    <Router>
      <AuthProvider>
        <LocationProvider>
          <CartProvider>
            <div className="flex flex-col min-h-screen bg-slate-50 text-slate-900 font-sans antialiased selection:bg-orange-500 selection:text-white">
              <Navbar />
              <main className="flex-1">
                <Routes>
                  {/* Customer authentication pages (public for everyone) */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<LoginPage initialMode="register" />} />
                  <Route path="/signin" element={<LoginPage />} />

                  {/* Owner-only portal login pages (separate, no public registration) */}
                  <Route path="/admin/login" element={<PortalLoginPage role="admin" />} />
                  <Route path="/delivery/login" element={<PortalLoginPage role="delivery" />} />
                  <Route path="/partner/login" element={<PortalLoginPage role="restaurant" />} />

                  {/* Customer-facing public/customer pages */}
                  <Route path="/" element={<CustomerRoute><HomePage /></CustomerRoute>} />
                  <Route path="/restaurants" element={<CustomerRoute><RestaurantListingPage /></CustomerRoute>} />
                  <Route path="/foods" element={<CustomerRoute><FoodsPage /></CustomerRoute>} />
                  <Route path="/restaurant/:id" element={<CustomerRoute><RestaurantDetailsPage /></CustomerRoute>} />
                  <Route path="/search" element={<CustomerRoute><FoodSearchPage /></CustomerRoute>} />
                  <Route path="/checkout" element={<CustomerRoute><CheckoutPage /></CustomerRoute>} />
                  <Route path="/cart" element={<CustomerRoute><CartPage /></CustomerRoute>} />
                  <Route path="/orders/:id/tracking" element={<CustomerRoute><OrderTrackingPage /></CustomerRoute>} />
                  <Route path="/account" element={<CustomerRoute><UserAccountPage /></CustomerRoute>} />
                  <Route path="/chat" element={<CustomerRoute><AIChatbotPage /></CustomerRoute>} />
                  {/* Role-protected portals (each redirects to its own private login page) */}
                  <Route path="/admin" element={<RoleRoute allowedRoles={['admin']} loginPath="/admin/login"><AdminDashboard /></RoleRoute>} />
                  <Route path="/partner" element={<RoleRoute allowedRoles={['restaurant', 'admin']} loginPath="/partner/login"><RestaurantDashboard /></RoleRoute>} />
                  <Route path="/delivery" element={<RoleRoute allowedRoles={['delivery', 'admin']} loginPath="/delivery/login"><DeliveryDashboard /></RoleRoute>} />
                </Routes>
              </main>
              <Footer />
              <MobileBottomNav />
              <CartDrawer />
              <FloatingCartBar />
              <LocationModal />
              <AuthModal />
              <ConflictModal />
              <AIChatBot />
            </div>
          </CartProvider>
        </LocationProvider>
      </AuthProvider>
    </Router>
  );
}
