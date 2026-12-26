import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from './AuthContext';

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [cart, setCart] = useState({
    items: [],
    restaurant: null,
    subtotal: 0,
    deliveryFee: 35,
    tax: 0,
    platformFee: 5,
    discount: 0,
    tip: 0,
    finalTotal: 0,
    coupon: null,
  });
  const [loading, setLoading] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [conflictModal, setConflictModal] = useState({
    isOpen: false,
    pendingItem: null,
    currentRestaurantName: '',
  });

  // Fetch cart from server whenever user is logged in
  useEffect(() => {
    if (user) {
      fetchServerCart();
    } else {
      // Load guest cart from localStorage
      const saved = localStorage.getItem('foodswift_guest_cart');
      if (saved) {
        try {
          setCart(JSON.parse(saved));
        } catch (e) {}
      }
    }
  }, [user]);

  // Persist cart to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem('foodswift_guest_cart', JSON.stringify(cart));
    } catch (e) {}
  }, [cart]);

  const fetchServerCart = async () => {
    try {
      setLoading(true);
      const res = await api.get('/cart');
      if (res.data?.success && res.data?.data && res.data.data.items?.length > 0) {
        setCart(res.data.data);
      }
    } catch (e) {
      console.warn('Failed to fetch server cart, using local:', e.message);
    } finally {
      setLoading(false);
    }
  };

  const addItem = async ({ foodItem, quantity = 1, portionSize = 'Standard', addOns = [], forceClear = false }) => {
    const currentRestId = cart.restaurant?._id || (typeof cart.restaurant === 'string' ? cart.restaurant : null);
    const targetRestId = foodItem.restaurant?._id || (typeof foodItem.restaurant === 'string' ? foodItem.restaurant : null);

    if (
      cart.items?.length > 0 &&
      currentRestId &&
      targetRestId &&
      currentRestId.toString() !== targetRestId.toString() &&
      !forceClear
    ) {
      setConflictModal({
        isOpen: true,
        pendingItem: { foodItem, quantity, portionSize, addOns },
        currentRestaurantName: cart.restaurant?.name || 'another restaurant',
      });
      return { conflict: true };
    }

    const unitPrice = Number(foodItem.discountPrice || foodItem.price || 0);
    const addOnsTotal = (addOns || []).reduce((acc, a) => acc + (Number(a.price) || 0), 0);
    const itemPrice = unitPrice + addOnsTotal;

    let newItems = forceClear ? [] : [...(cart.items || [])];
    const existingIdx = newItems.findIndex(
      (i) => (i.foodItem?._id || i.foodItem) === foodItem._id && i.portionSize === portionSize
    );

    if (existingIdx > -1) {
      newItems[existingIdx].quantity += Number(quantity);
      const effectivePrice = Number(newItems[existingIdx].price) || itemPrice;
      newItems[existingIdx].itemTotal = effectivePrice * newItems[existingIdx].quantity;
    } else {
      newItems.push({
        _id: 'item_' + Date.now(),
        foodItem: foodItem._id,
        name: foodItem.name,
        price: itemPrice,
        quantity: Number(quantity),
        imageUrl: foodItem.imageUrl,
        isVeg: foodItem.isVeg,
        portionSize,
        addOns,
        itemTotal: itemPrice * Number(quantity),
      });
    }

    const subtotal = newItems.reduce((acc, i) => acc + (Number(i.itemTotal) || (Number(i.price) || 0) * (i.quantity || 1)), 0);
    const deliveryFee = subtotal > 500 ? 0 : 35;
    const platformFee = 5;
    const tax = Math.round(subtotal * 0.05);
    const finalTotal = subtotal + deliveryFee + platformFee + tax;

    const updatedCart = {
      items: newItems,
      restaurant: foodItem.restaurant || cart.restaurant,
      subtotal,
      deliveryFee,
      tax,
      platformFee,
      discount: 0,
      tip: 0,
      finalTotal,
      coupon: null,
    };

    setCart(updatedCart);
    try {
      localStorage.setItem('foodswift_guest_cart', JSON.stringify(updatedCart));
    } catch (e) {}

    // Try server sync if user is logged in
    if (user) {
      try {
        setLoading(true);
        const res = await api.post('/cart/items', {
          foodItemId: foodItem._id,
          name: foodItem.name,
          price: itemPrice,
          imageUrl: foodItem.imageUrl,
          isVeg: foodItem.isVeg,
          restaurant: foodItem.restaurant || cart.restaurant,
          quantity: Number(quantity),
          portionSize,
          addOns,
          forceClear,
        });

        if (res.data?.success && res.data?.data) {
          setCart(res.data.data);
          try {
            localStorage.setItem('foodswift_guest_cart', JSON.stringify(res.data.data));
          } catch (e) {}
        }
      } catch (err) {
        if (err.response && err.response.status === 409 && err.response.data.conflict) {
          setConflictModal({
            isOpen: true,
            pendingItem: { foodItem, quantity, portionSize, addOns },
            currentRestaurantName: err.response.data.currentRestaurant || 'another restaurant',
          });
          return { conflict: true };
        }
        console.warn('Backend cart sync skipped; local cart used:', err.message);
      } finally {
        setLoading(false);
      }
    }

    navigate('/cart');
    return { success: true };
  };

  const updateQuantity = async (itemId, newQty) => {
    let newItems = [...(cart.items || [])];
    const idx = newItems.findIndex((i) => i._id === itemId || (i.foodItem?._id || i.foodItem) === itemId);
    if (idx > -1) {
      if (newQty <= 0) {
        newItems.splice(idx, 1);
      } else {
        const itemPrice = Number(newItems[idx].price) || 0;
        newItems[idx].quantity = newQty;
        newItems[idx].itemTotal = itemPrice * newQty;
      }
    }

    if (newItems.length === 0) {
      clearCart();
      return;
    }

    const subtotal = newItems.reduce((acc, i) => acc + (Number(i.itemTotal) || (Number(i.price) || 0) * (i.quantity || 1)), 0);
    const deliveryFee = subtotal > 500 ? 0 : 35;
    const platformFee = 5;
    const tax = Math.round(subtotal * 0.05);
    const discount = Number(cart.discount) || 0;
    const tip = Number(cart.tip) || 0;
    const finalTotal = Math.max(0, subtotal + deliveryFee + platformFee + tax - discount + tip);

    const updated = {
      ...cart,
      items: newItems,
      subtotal,
      deliveryFee,
      tax,
      platformFee,
      finalTotal,
    };
    setCart(updated);
    try {
      localStorage.setItem('foodswift_guest_cart', JSON.stringify(updated));
    } catch (e) {}

    if (user) {
      try {
        const res = await api.patch(`/cart/items/${itemId}`, { quantity: newQty });
        if (res.data?.success && res.data?.data) {
          setCart(res.data.data);
          try {
            localStorage.setItem('foodswift_guest_cart', JSON.stringify(res.data.data));
          } catch (e) {}
        }
      } catch (e) {
        console.warn('Backend update quantity sync skipped:', e.message);
      }
    }
  };

  const removeItem = async (itemId) => {
    await updateQuantity(itemId, 0);
  };

  const clearCart = async () => {
    if (user) {
      await api.delete('/cart');
    }
    setCart({
      items: [],
      restaurant: null,
      subtotal: 0,
      deliveryFee: 35,
      tax: 0,
      platformFee: 5,
      discount: 0,
      tip: 0,
      finalTotal: 0,
      coupon: null,
    });
    localStorage.removeItem('foodswift_guest_cart');
  };

  const applyCoupon = async (code) => {
    if (!code) return;
    try {
      const res = await api.post('/coupons/validate', {
        code,
        subtotal: cart.subtotal,
        restaurantId: cart.restaurant?._id || cart.restaurant,
      });

      if (res.data.success) {
        const { discount, coupon: validatedCoupon } = res.data.data;
        const newTotal = Math.max(0, cart.subtotal + cart.deliveryFee + cart.tax + cart.platformFee + (cart.tip || 0) - res.data.data.discount);
        setCart((prev) => ({
          ...prev,
          discount: res.data.data.discount,
          coupon: res.data.data,
          finalTotal: newTotal,
        }));
        return { success: true, message: res.data.message };
      }
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Invalid coupon code',
      };
    }
  };

  const setTip = (amount) => {
    const newTotal = Math.max(0, cart.subtotal + cart.deliveryFee + cart.tax + cart.platformFee + Number(amount) - (cart.discount || 0));
    setCart((prev) => ({
      ...prev,
      tip: Number(amount),
      finalTotal: newTotal,
    }));
  };

  const resolveConflict = async (proceed) => {
    if (proceed && conflictModal.pendingItem) {
      await addItem({ ...conflictModal.pendingItem, forceClear: true });
    }
    setConflictModal({ isOpen: false, pendingItem: null, currentRestaurantName: '' });
  };

  const itemCount = (cart?.items || []).reduce((acc, i) => acc + (i.quantity || 1), 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        itemCount,
        loading,
        cartDrawerOpen,
        setCartDrawerOpen,
        conflictModal,
        resolveConflict,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        applyCoupon,
        setTip,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
