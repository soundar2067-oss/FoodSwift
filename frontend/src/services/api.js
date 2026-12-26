import axios from 'axios';
import {
  MOCK_RESTAURANTS,
  MOCK_FOODS,
  MOCK_COUPONS,
  MOCK_ADMIN_STATS,
  MOCK_ADMIN_ORDERS,
  MOCK_DELIVERY_PROFILE,
  MOCK_DELIVERY_ORDERS,
  getMockMenu,
} from '../data/mockShowcaseData';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Intercept requests to attach token from localStorage if available
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('foodswift_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Intercept responses — if backend is sleeping or offline on Render, supply showcase data
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const method = (error.config?.method || 'get').toLowerCase();

    // ── Addresses Fallback (ALWAYS — works even on 401/500 from backend) ──────
    // This runs no matter what error code backend returns, so checkout & account
    // address tab always work using localStorage even without a live database.
    if (url.includes('/addresses') && error.config) {
      let savedAddresses;
      try {
        savedAddresses = JSON.parse(localStorage.getItem('foodswift_user_addresses') || 'null');
      } catch (e) {
        savedAddresses = null;
      }

      if (!savedAddresses || savedAddresses.length === 0) {
        savedAddresses = [
          {
            _id: 'addr_default_1',
            label: 'Home',
            houseNo: 'Flat 4B, Green Meadows Apartment',
            street: 'Saradha College Main Road',
            locality: 'Fairlands',
            landmark: 'Near Salem New Bus Stand',
            city: 'Salem',
            state: 'Tamil Nadu',
            pincode: '636016',
            isDefault: true,
          },
          {
            _id: 'addr_default_2',
            label: 'Work',
            houseNo: 'Tech Park, 2nd Floor',
            street: 'Five Roads Junction, Meyyanur',
            locality: 'Meyyanur',
            landmark: 'Near ARRS Multiplex',
            city: 'Salem',
            state: 'Tamil Nadu',
            pincode: '636009',
            isDefault: false,
          },
        ];
        localStorage.setItem('foodswift_user_addresses', JSON.stringify(savedAddresses));
      }

      if (method === 'post' && !url.match(/\/addresses\/[a-zA-Z0-9_-]+/)) {
        const body = typeof error.config.data === 'string'
          ? JSON.parse(error.config.data)
          : error.config.data || {};
        const newAddress = {
          _id: 'addr_' + Date.now(),
          label: body.label || 'Home',
          houseNo: body.houseNo || '',
          street: body.street || '',
          locality: body.locality || 'Fairlands',
          landmark: body.landmark || '',
          city: body.city || 'Salem',
          state: body.state || 'Tamil Nadu',
          pincode: body.pincode || '636016',
          isDefault: Boolean(body.isDefault),
        };
        savedAddresses = [newAddress, ...savedAddresses];
        localStorage.setItem('foodswift_user_addresses', JSON.stringify(savedAddresses));
        return Promise.resolve({ status: 201, data: { success: true, data: newAddress } });
      }

      if (method === 'delete') {
        const idMatch = url.match(/\/addresses\/([a-zA-Z0-9_-]+)/);
        const idToDelete = idMatch ? idMatch[1] : null;
        if (idToDelete) {
          savedAddresses = savedAddresses.filter((a) => a._id !== idToDelete);
          localStorage.setItem('foodswift_user_addresses', JSON.stringify(savedAddresses));
        }
        return Promise.resolve({ status: 200, data: { success: true, message: 'Address removed' } });
      }

      // GET /addresses
      return Promise.resolve({
        status: 200,
        data: { success: true, count: savedAddresses.length, data: savedAddresses },
      });
    }

    // ── Cart Fallback (ALWAYS — works even on 401/500) ─────────────────────────
    if (url.includes('/cart') && error.config) {
      let guestCart;
      try {
        guestCart = JSON.parse(localStorage.getItem('foodswift_guest_cart') || 'null');
      } catch (e) {
        guestCart = null;
      }
      if (!guestCart) {
        guestCart = { items: [], restaurant: null, subtotal: 0, deliveryFee: 35, tax: 0, platformFee: 5, finalTotal: 0, tip: 0, discount: 0 };
        localStorage.setItem('foodswift_guest_cart', JSON.stringify(guestCart));
      }

      if (method === 'post' && url.endsWith('/cart/items')) {
        const body = typeof error.config.data === 'string' ? JSON.parse(error.config.data) : error.config.data || {};
        const food = MOCK_FOODS.find((f) => f._id === (body.foodItemId || body.foodItem));
        const itemPrice = Number(body.price) || (food ? (food.discountPrice || food.price) : 199);
        const itemName = body.name || (food ? food.name : 'Food Item');
        const itemImage = body.imageUrl || (food ? food.imageUrl : '');
        const itemIsVeg = body.isVeg !== undefined ? body.isVeg : (food ? food.isVeg : true);

        const existing = guestCart.items.find((i) => (i.foodItem?._id || i.foodItem) === (body.foodItemId || body.foodItem));
        if (existing) {
          existing.quantity += Number(body.quantity) || 1;
          existing.itemTotal = (existing.price || itemPrice) * existing.quantity;
        } else {
          const qty = Number(body.quantity) || 1;
          guestCart.items.push({
            _id: 'ci_' + Date.now(),
            foodItem: body.foodItemId || body.foodItem,
            name: itemName,
            price: itemPrice,
            quantity: qty,
            imageUrl: itemImage,
            isVeg: itemIsVeg,
            portionSize: body.portionSize || 'Standard',
            addOns: body.addOns || [],
            itemTotal: itemPrice * qty,
          });
        }
        const sub = guestCart.items.reduce((s, i) => s + (Number(i.itemTotal) || (Number(i.price) || 0) * (i.quantity || 1)), 0);
        guestCart.subtotal = sub;
        guestCart.deliveryFee = sub > 500 ? 0 : 35;
        guestCart.platformFee = 5;
        guestCart.tax = Math.round(sub * 0.05);
        guestCart.finalTotal = Math.max(0, sub + guestCart.deliveryFee + guestCart.platformFee + guestCart.tax - (guestCart.discount || 0) + (guestCart.tip || 0));
        if (body.restaurant) guestCart.restaurant = body.restaurant;
        localStorage.setItem('foodswift_guest_cart', JSON.stringify(guestCart));
        return Promise.resolve({ status: 200, data: { success: true, data: guestCart } });
      }

      if (method === 'patch' && url.includes('/cart/items/')) {
        const itemIdMatch = url.match(/\/cart\/items\/([a-zA-Z0-9_-]+)/);
        const itemId = itemIdMatch ? itemIdMatch[1] : null;
        const body = typeof error.config.data === 'string' ? JSON.parse(error.config.data) : error.config.data || {};
        const newQty = Number(body.quantity);

        const idx = guestCart.items.findIndex((i) => i._id === itemId || (i.foodItem?._id || i.foodItem) === itemId);
        if (idx > -1) {
          if (newQty <= 0) {
            guestCart.items.splice(idx, 1);
          } else {
            guestCart.items[idx].quantity = newQty;
            guestCart.items[idx].itemTotal = (Number(guestCart.items[idx].price) || 0) * newQty;
          }
        }
        const sub = guestCart.items.reduce((s, i) => s + (Number(i.itemTotal) || (Number(i.price) || 0) * (i.quantity || 1)), 0);
        guestCart.subtotal = sub;
        guestCart.deliveryFee = sub > 500 ? 0 : 35;
        guestCart.platformFee = 5;
        guestCart.tax = Math.round(sub * 0.05);
        guestCart.finalTotal = Math.max(0, sub + guestCart.deliveryFee + guestCart.platformFee + guestCart.tax - (guestCart.discount || 0) + (guestCart.tip || 0));
        localStorage.setItem('foodswift_guest_cart', JSON.stringify(guestCart));
        return Promise.resolve({ status: 200, data: { success: true, data: guestCart } });
      }

      if (method === 'delete') {
        guestCart = { items: [], restaurant: null, subtotal: 0, deliveryFee: 35, tax: 0, platformFee: 5, finalTotal: 0 };
        localStorage.setItem('foodswift_guest_cart', JSON.stringify(guestCart));
        return Promise.resolve({ status: 200, data: { success: true, data: guestCart } });
      }

      return Promise.resolve({ status: 200, data: { success: true, data: guestCart } });
    }

    // ── Orders Fallback (ALWAYS — works even on 401/500) ───────────────────────
    if (url.includes('/orders') && error.config && !url.includes('/admin/') && !url.includes('/delivery/')) {
      if (method === 'post') {
        const body = typeof error.config.data === 'string' ? JSON.parse(error.config.data) : error.config.data || {};
        let guestCart = null;
        try {
          guestCart = JSON.parse(localStorage.getItem('foodswift_guest_cart') || 'null');
        } catch (e) {
          guestCart = null;
        }

        const orderItems = (body.items && body.items.length > 0)
          ? body.items.map((item, idx) => ({
              _id: item._id || `item_${idx + 1}`,
              name: item.name || 'Food Item',
              quantity: Number(item.quantity) || 1,
              price: Number(item.price) || 0,
              itemTotal: (Number(item.price) || 0) * (Number(item.quantity) || 1),
              isVeg: item.isVeg !== undefined ? item.isVeg : true,
              imageUrl: item.imageUrl || '',
              portionSize: item.portionSize || 'Standard',
            }))
          : (guestCart?.items || []);

        const subtotal = orderItems.reduce((s, i) => s + (Number(i.itemTotal) || (Number(i.price) || 0) * (Number(i.quantity) || 1)), 0);
        const deliveryFee = subtotal > 500 ? 0 : (subtotal > 0 ? 35 : 0);
        const platformFee = subtotal > 0 ? 5 : 0;
        const tax = Math.round(subtotal * 0.05);
        const discount = Number(guestCart?.discount) || 0;
        const tip = Number(body.tip) || Number(guestCart?.tip) || 0;
        const totalAmount = Math.max(0, subtotal + deliveryFee + platformFee + tax - discount + tip);

        const restObj = guestCart?.restaurant || null;
        const newOrder = {
          _id: 'ord_' + Date.now(),
          orderNumber: `FS-TN-${Date.now().toString().slice(-6)}`,
          orderStatus: 'confirmed',
          paymentStatus: body.paymentMethod === 'cod' ? 'pending' : 'paid',
          paymentMethod: body.paymentMethod || 'upi_qr',
          isPaid: body.paymentMethod !== 'cod',
          subtotal,
          deliveryFee,
          platformFee,
          tax,
          discount,
          tip,
          totalAmount,
          restaurantSnapshot: {
            name: restObj?.name || 'Salem RR Biryani Unavagam',
            locality: restObj?.locality ? `${restObj.locality}, Salem` : 'Fairlands, Salem',
            coordinates: restObj?.coordinates || { lat: 11.6680, lng: 78.1430 },
          },
          deliveryAddress: {
            houseNo: body.deliveryAddress?.houseNo || 'No 45',
            street: body.deliveryAddress?.street || 'Saradha College Main Road',
            locality: body.deliveryAddress?.locality || 'Fairlands',
            city: body.deliveryAddress?.city || 'Salem',
            state: body.deliveryAddress?.state || 'Tamil Nadu',
            pincode: body.deliveryAddress?.pincode || '636016',
            coordinates: { lat: 11.6780, lng: 78.1415 },
          },
          items: orderItems,
          deliveryPartnerDetails: {
            name: 'Karthik S (Tamil Nadu Fleet)',
            phone: '+919443200003',
            vehicleNumber: 'TN 30 BD 5521 (Hero Splendor)',
            currentLocation: { lat: 11.6710, lng: 78.1425 },
          },
          createdAt: new Date().toISOString(),
        };

        try {
          localStorage.setItem(`foodswift_order_${newOrder._id}`, JSON.stringify(newOrder));
          const history = JSON.parse(localStorage.getItem('foodswift_user_orders') || '[]');
          localStorage.setItem('foodswift_user_orders', JSON.stringify([newOrder, ...history]));
        } catch (e) {}

        return Promise.resolve({
          status: 201,
          data: { success: true, data: newOrder },
        });
      }

      if (url.includes('/orders/')) {
        const orderIdMatch = url.match(/\/orders\/([a-zA-Z0-9_-]+)/);
        const orderId = orderIdMatch ? orderIdMatch[1] : 'latest';
        let saved = null;
        try {
          saved = JSON.parse(localStorage.getItem(`foodswift_order_${orderId}`) || 'null');
        } catch (e) {}

        const returnedOrder = saved || {
          _id: orderId,
          orderNumber: `FS-TN-${Date.now().toString().slice(-6)}`,
          orderStatus: 'out_for_delivery',
          paymentStatus: 'paid',
          paymentMethod: 'upi_qr',
          isPaid: true,
          totalAmount: 349,
          restaurantSnapshot: {
            name: 'Salem RR Biryani Unavagam',
            locality: 'Fairlands, Salem',
            coordinates: { lat: 11.6680, lng: 78.1430 },
          },
          deliveryAddress: {
            houseNo: 'No 45',
            street: 'Saradha College Main Road',
            locality: 'Fairlands',
            city: 'Salem',
            state: 'Tamil Nadu',
            pincode: '636016',
            coordinates: { lat: 11.6780, lng: 78.1415 },
          },
          items: [
            {
              _id: 'item_1',
              name: 'Salem Special Mutton Biryani (Seeraga Samba)',
              quantity: 1,
              price: 249,
              itemTotal: 249,
              isVeg: false,
              imageUrl: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500&auto=format&fit=crop&q=80',
            },
          ],
          deliveryPartnerDetails: {
            name: 'Karthik S (Tamil Nadu Fleet)',
            phone: '+919443200003',
            vehicleNumber: 'TN 30 BD 5521 (Hero Splendor)',
            currentLocation: { lat: 11.6710, lng: 78.1425 },
          },
          createdAt: new Date().toISOString(),
        };

        return Promise.resolve({
          status: 200,
          data: { success: true, data: returnedOrder },
        });
      }

      // GET /orders list
      let history = [];
      try {
        history = JSON.parse(localStorage.getItem('foodswift_user_orders') || '[]');
      } catch (e) {}
      return Promise.resolve({
        status: 200,
        data: { success: true, data: history },
      });
    }

    // ── Payments Fallback (ALWAYS — works even on 401/500) ─────────────────────
    if (url.includes('/payments') && error.config) {
      const body = typeof error.config.data === 'string' ? JSON.parse(error.config.data) : error.config.data || {};
      let order = null;
      if (body.orderId) {
        try {
          order = JSON.parse(localStorage.getItem(`foodswift_order_${body.orderId}`) || 'null');
        } catch (e) {}
      }

      if (url.includes('/payments/generate-upi-qr')) {
        const amount = order?.totalAmount || 415;
        const trRef = 'UPI9443' + Date.now().toString().slice(-6);
        const upiString = `upi://pay?pa=foodswift.salem@okaxis&pn=FoodSwift&am=${amount}&cu=INR&tr=${trRef}`;
        return Promise.resolve({
          status: 200,
          data: {
            success: true,
            data: {
              orderId: body.orderId || 'mock_order',
              amount,
              payeeVpa: 'foodswift.salem@okaxis',
              upiString,
              qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(upiString)}`,
              transactionRef: trRef,
            },
          },
        });
      }

      if (url.includes('/payments/verify-upi-qr') || url.includes('/payments/verify')) {
        if (order) {
          order.paymentStatus = 'paid';
          order.isPaid = true;
          try {
            localStorage.setItem(`foodswift_order_${order._id}`, JSON.stringify(order));
          } catch (e) {}
        }
        return Promise.resolve({
          status: 200,
          data: { success: true, message: 'Payment verified successfully' },
        });
      }
    }

    // ── Delivery Rider Fleet Portal Fallbacks (ALWAYS — works even on 401/500) ──
    if (url.includes('/delivery/') && error.config) {
      if (url.includes('/delivery/profile')) {
        let isAvailable = MOCK_DELIVERY_PROFILE.isAvailable;
        try {
          const savedAvail = localStorage.getItem('foodswift_delivery_available');
          if (savedAvail !== null) isAvailable = savedAvail === 'true';
        } catch (e) {}
        return Promise.resolve({
          status: 200,
          data: { success: true, data: { ...MOCK_DELIVERY_PROFILE, isAvailable } },
        });
      }

      if (url.includes('/delivery/toggle-availability')) {
        let isAvailable = true;
        try {
          const savedAvail = localStorage.getItem('foodswift_delivery_available');
          const current = savedAvail !== null ? savedAvail === 'true' : MOCK_DELIVERY_PROFILE.isAvailable;
          isAvailable = !current;
          localStorage.setItem('foodswift_delivery_available', String(isAvailable));
        } catch (e) {}
        return Promise.resolve({
          status: 200,
          data: { success: true, isAvailable },
        });
      }

      // Helper to load/save delivery orders in localStorage
      const loadDeliveryOrders = () => {
        try {
          const saved = JSON.parse(localStorage.getItem('foodswift_delivery_orders') || 'null');
          if (Array.isArray(saved) && saved.length > 0) return saved;
        } catch (e) {}
        const seeded = MOCK_DELIVERY_ORDERS.map((o) => ({ ...o }));
        try {
          localStorage.setItem('foodswift_delivery_orders', JSON.stringify(seeded));
        } catch (e) {}
        return seeded;
      };

      // Check /accept and /status BEFORE the generic /delivery/orders check!
      if (url.includes('/delivery/orders/') && url.includes('/accept')) {
        const idMatch = url.match(/\/delivery\/orders\/([a-zA-Z0-9_-]+)\/accept/);
        const orderId = idMatch ? idMatch[1] : null;
        const orders = loadDeliveryOrders();
        const updated = orders.map((o) =>
          o._id === orderId ? { ...o, orderStatus: 'assigned', deliveryPartner: 'owner_delivery' } : o
        );
        try {
          localStorage.setItem('foodswift_delivery_orders', JSON.stringify(updated));
        } catch (e) {}
        return Promise.resolve({
          status: 200,
          data: { success: true, message: 'Delivery accepted successfully' },
        });
      }

      if (url.includes('/delivery/orders/') && url.includes('/status')) {
        const idMatch = url.match(/\/delivery\/orders\/([a-zA-Z0-9_-]+)\/status/);
        const orderId = idMatch ? idMatch[1] : null;
        const body = typeof error.config.data === 'string' ? JSON.parse(error.config.data) : error.config.data || {};
        const newStatus = body.status || 'out_for_delivery';
        const orders = loadDeliveryOrders();
        const updated = orders.map((o) =>
          o._id === orderId
            ? {
                ...o,
                orderStatus: newStatus,
                paymentStatus: body.cashCollected ? 'collected_cod' : o.paymentStatus,
                isPaid: body.cashCollected ? true : o.isPaid,
              }
            : o
        );
        try {
          localStorage.setItem('foodswift_delivery_orders', JSON.stringify(updated));
        } catch (e) {}
        return Promise.resolve({
          status: 200,
          data: { success: true, message: 'Order status updated successfully' },
        });
      }

      if (url.includes('/delivery/orders')) {
        const orders = loadDeliveryOrders();
        return Promise.resolve({
          status: 200,
          data: { success: true, data: orders },
        });
      }
    }

    // ── Admin Portal Fallbacks (ALWAYS — works even on 401/500) ────────────────
    if (url.includes('/admin/') && error.config) {
      if (url.includes('/admin/stats')) {
        return Promise.resolve({
          status: 200,
          data: { success: true, stats: MOCK_ADMIN_STATS },
        });
      }

      if (url.includes('/admin/restaurants')) {
        return Promise.resolve({
          status: 200,
          data: { success: true, data: MOCK_RESTAURANTS },
        });
      }

      if (url.includes('/admin/orders')) {
        return Promise.resolve({
          status: 200,
          data: {
            success: true,
            data: MOCK_ADMIN_ORDERS,
            total: MOCK_ADMIN_ORDERS.length,
            page: 1,
            totalPages: 1,
          },
        });
      }

      if (url.includes('/admin/coupons')) {
        if (method === 'post') {
          const body = typeof error.config.data === 'string' ? JSON.parse(error.config.data) : error.config.data || {};
          const newCoupon = { _id: 'cp_' + Date.now(), ...body };
          return Promise.resolve({ status: 201, data: { success: true, data: newCoupon } });
        }
        return Promise.resolve({
          status: 200,
          data: { success: true, data: MOCK_COUPONS },
        });
      }

      if (url.includes('/toggle-verification')) {
        return Promise.resolve({
          status: 200,
          data: { success: true, data: { isVerified: true } },
        });
      }
    }

    // For all other endpoints, only fallback on network/4xx/5xx that indicate server unavailability
    const isNetworkOr404 =
      !error.response ||
      error.response.status === 404 ||
      error.response.status === 500 ||
      error.response.status === 502 ||
      error.response.status === 503;

    if (isNetworkOr404 && error.config) {


      // ── Customer Restaurants & Menu Fallbacks ───────────────────
      if (url.includes('/restaurants') && !url.includes('/menu')) {
        const idMatch = url.match(/\/restaurants\/([a-zA-Z0-9_-]+)/);
        if (idMatch && idMatch[1] && !idMatch[1].startsWith('?')) {
          const reqId = idMatch[1];
          const found = MOCK_RESTAURANTS.find((r) => r._id === reqId || r.slug === reqId) || MOCK_RESTAURANTS[0];
          return Promise.resolve({
            status: 200,
            data: { success: true, data: found },
          });
        }

        return Promise.resolve({
          status: 200,
          data: {
            success: true,
            data: MOCK_RESTAURANTS,
            total: MOCK_RESTAURANTS.length,
            pages: 1,
          },
        });
      }

      if (url.includes('/menu')) {
        const idMatch = url.match(/\/restaurants\/([a-zA-Z0-9_-]+)\/menu/);
        const reqId = idMatch ? idMatch[1] : null;
        return Promise.resolve({
          status: 200,
          data: {
            success: true,
            data: getMockMenu(reqId),
          },
        });
      }

      if (url.includes('/foods')) {
        return Promise.resolve({
          status: 200,
          data: {
            success: true,
            data: MOCK_FOODS,
            total: MOCK_FOODS.length,
          },
        });
      }


      if (url.includes('/coupons')) {
        return Promise.resolve({
          status: 200,
          data: {
            success: true,
            data: MOCK_COUPONS,
          },
        });
      }
    }

    return Promise.reject(error);
  }
);

export default api;
