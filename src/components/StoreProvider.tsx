'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type {
  CancelReason,
  CartItem,
  CrmMessage,
  DemoUserContext,
  OrderRecord,
  PurchaseType,
  RetentionOfferType,
  Subscription,
  SubscriptionCycleDays,
  TrackedEventRecord,
} from '@/lib/types';
import { getProductById } from '@/lib/data/products';
import {
  getDemoUserContext,
  getTrackedEvents,
  initAnalytics,
  subscribeEventUpdates,
  trackEvent,
} from '@/lib/analytics/tracker';
import {
  dismissCrmMessage,
  getActiveCrmMessages,
  subscribeCrmUpdates,
  triggerCrmScenario,
} from '@/lib/crm/engine';

const STORAGE_CART = 'toyak_cart_v2';
const STORAGE_SUBS = 'toyak_subs_v2';
const STORAGE_ORDERS = 'toyak_orders_v2';

const INITIAL_SUBSCRIPTIONS: Subscription[] = [
  {
    id: 'sub_001',
    productId: 'prod_b_complex',
    productName: '액티브 비타민 B 콤플렉스',
    monthlyPrice: 28900,
    cycleDays: 30,
    status: 'active',
    subMonths: 4,
    ltvAmount: 115600,
    nextBillingDate: '2027-01-10',
  },
  {
    id: 'sub_002',
    productId: 'prod_probiotics',
    productName: '멀티 바이오틱스 100억',
    monthlyPrice: 30600,
    cycleDays: 30,
    status: 'active',
    subMonths: 2,
    ltvAmount: 61200,
    nextBillingDate: '2027-01-18',
  },
];

interface StoreContextValue {
  cart: CartItem[];
  subscriptions: Subscription[];
  orders: OrderRecord[];
  userContext: DemoUserContext;
  trackedEvents: TrackedEventRecord[];
  crmMessages: CrmMessage[];
  cartCount: number;
  cartTotal: number;
  addToCart: (
    productId: string,
    purchaseType: PurchaseType,
    cycleDays?: SubscriptionCycleDays,
    quantity?: number,
  ) => void;
  updateCartQuantity: (productId: string, purchaseType: PurchaseType, delta: number) => void;
  removeFromCart: (productId: string, purchaseType: PurchaseType) => void;
  clearCart: () => void;
  completeDemoOrder: (couponCode?: string, discountAmount?: number) => OrderRecord;
  updateSubscriptionCycle: (subId: string, afterDays: SubscriptionCycleDays) => void;
  applyRetentionOffer: (subId: string, offerType: RetentionOfferType) => void;
  cancelSubscription: (subId: string, reason: CancelReason) => void;
  reactivateSubscription: (subId: string) => void;
  dismissCrm: (id: string) => void;
  refreshUserContext: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const SSR_FALLBACK_USER: DemoUserContext = {
  userId: 'usr_demo',
  sessionId: 'ses_demo',
  abGroup: 'A',
  healthTags: [],
  utmSource: 'direct',
};

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(INITIAL_SUBSCRIPTIONS);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [userContext, setUserContext] = useState<DemoUserContext>(SSR_FALLBACK_USER);
  const [trackedEvents, setTrackedEvents] = useState<TrackedEventRecord[]>([]);
  const [crmMessages, setCrmMessages] = useState<CrmMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    initAnalytics();
    setUserContext(getDemoUserContext());
    setTrackedEvents(getTrackedEvents());
    setCrmMessages(getActiveCrmMessages());

    try {
      const savedCart = localStorage.getItem(STORAGE_CART);
      if (savedCart) setCart(JSON.parse(savedCart));
      const savedSubs = localStorage.getItem(STORAGE_SUBS);
      if (savedSubs) setSubscriptions(JSON.parse(savedSubs));
      const savedOrders = localStorage.getItem(STORAGE_ORDERS);
      if (savedOrders) setOrders(JSON.parse(savedOrders));
    } catch {
      // Ignore storage parse errors
    }
    setHydrated(true);

    const unsubEvents = subscribeEventUpdates(() => {
      setTrackedEvents([...getTrackedEvents()]);
      setUserContext(getDemoUserContext());
    });
    const unsubCrm = subscribeCrmUpdates(() => {
      setCrmMessages([...getActiveCrmMessages()]);
    });

    return () => {
      unsubEvents();
      unsubCrm();
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_CART, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_SUBS, JSON.stringify(subscriptions));
    } catch {
      // ignore
    }
  }, [subscriptions, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_ORDERS, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders, hydrated]);

  const refreshUserContext = useCallback(() => {
    setUserContext(getDemoUserContext());
    setTrackedEvents([...getTrackedEvents()]);
    setCrmMessages([...getActiveCrmMessages()]);
  }, []);

  const addToCart = useCallback(
    (
      productId: string,
      purchaseType: PurchaseType,
      cycleDays: SubscriptionCycleDays = 30,
      quantity = 1,
    ) => {
      const product = getProductById(productId);
      if (!product) return;
      const unitPrice =
        purchaseType === 'subscription' ? product.subscriptionPrice : product.oneTimePrice;

      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === productId && i.purchaseType === purchaseType,
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity, cycleDays };
          return next;
        }
        return [
          ...prev,
          {
            productId: product.id,
            productName: product.name,
            purchaseType,
            cycleDays,
            quantity,
            unitPrice,
          },
        ];
      });

      void trackEvent('add_to_cart', {
        item_id: product.id,
        item_name: product.name,
        purchase_type: purchaseType,
        quantity,
        value: unitPrice * quantity,
        currency: 'KRW',
      });
    },
    [],
  );

  const updateCartQuantity = useCallback(
    (productId: string, purchaseType: PurchaseType, delta: number) => {
      setCart((prev) =>
        prev
          .map((item) =>
            item.productId === productId && item.purchaseType === purchaseType
              ? { ...item, quantity: item.quantity + delta }
              : item,
          )
          .filter((item) => item.quantity > 0),
      );
    },
    [],
  );

  const removeFromCart = useCallback((productId: string, purchaseType: PurchaseType) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.purchaseType === purchaseType)),
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const completeDemoOrder = useCallback(
    (couponCode?: string, discountAmount = 0): OrderRecord => {
      const ctx = getDemoUserContext();
      const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      const isSubscription = cart.some((item) => item.purchaseType === 'subscription');
      const shippingFee = isSubscription || subtotal >= 50000 ? 0 : 3000;
      const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount);
      const order: OrderRecord = {
        id: `ord_${Date.now().toString().slice(-6)}`,
        userId: ctx.userId,
        items: [...cart],
        subtotal,
        discountAmount,
        totalAmount,
        couponCode,
        isSubscription,
        createdAt: new Date().toISOString(),
      };

      setOrders((prev) => [order, ...prev]);

      // Add new subscriptions if any
      const newSubs: Subscription[] = cart
        .filter((i) => i.purchaseType === 'subscription')
        .map((i, idx) => ({
          id: `sub_${Date.now().toString().slice(-5)}_${idx}`,
          productId: i.productId,
          productName: i.productName,
          monthlyPrice: i.unitPrice,
          cycleDays: i.cycleDays,
          status: 'active',
          subMonths: 1,
          ltvAmount: i.unitPrice,
          nextBillingDate: '2027-01-25',
        }));

      if (newSubs.length > 0) {
        setSubscriptions((prev) => [...newSubs, ...prev]);
      }

      void trackEvent('purchase', {
        transaction_id: order.id,
        value: totalAmount,
        discount_amount: discountAmount,
        is_subscription: isSubscription,
        item_count: cart.reduce((s, i) => s + i.quantity, 0),
        currency: 'KRW',
      });

      setCart([]);
      return order;
    },
    [cart],
  );

  const updateSubscriptionCycle = useCallback(
    (subId: string, afterDays: SubscriptionCycleDays) => {
      const target = subscriptions.find((s) => s.id === subId);
      if (!target || target.cycleDays === afterDays) return;

      setSubscriptions((prev) =>
        prev.map((sub) => (sub.id === subId ? { ...sub, cycleDays: afterDays } : sub)),
      );

      void trackEvent('subscription_cycle_changed', {
        subscription_id: target.id,
        before_days: target.cycleDays,
        after_days: afterDays,
      });
    },
    [subscriptions],
  );

  const applyRetentionOffer = useCallback(
    (subId: string, offerType: RetentionOfferType) => {
      const target = subscriptions.find((s) => s.id === subId);
      if (!target) return;

      setSubscriptions((prev) =>
        prev.map((sub) =>
          sub.id === subId
            ? {
                ...sub,
                status: offerType === 'pause_1m' ? 'paused' : 'active',
                retentionOffer: offerType,
              }
            : sub,
        ),
      );

      void trackEvent('retention_offer_accepted', {
        subscription_id: target.id,
        offer_type: offerType,
        saved_mrr: target.monthlyPrice,
      });
    },
    [subscriptions],
  );

  const cancelSubscription = useCallback(
    (subId: string, reason: CancelReason) => {
      const target = subscriptions.find((s) => s.id === subId);
      if (!target) return;
      const ctx = getDemoUserContext();

      setSubscriptions((prev) =>
        prev.map((sub) =>
          sub.id === subId ? { ...sub, status: 'canceled', cancelReason: reason } : sub,
        ),
      );

      void trackEvent('subscription_canceled', {
        subscription_id: target.id,
        reason,
        lost_mrr: target.monthlyPrice,
        ltv_amount: target.ltvAmount,
      });
      void triggerCrmScenario('camp_churn_defense', ctx, {
        subscriptionId: target.id,
        productName: target.productName,
        reason,
        subMonths: target.subMonths,
        ltvAmount: target.ltvAmount,
      });
    },
    [subscriptions],
  );

  const reactivateSubscription = useCallback((subId: string) => {
    setSubscriptions((prev) =>
      prev.map((sub) =>
        sub.id === subId
          ? { ...sub, status: 'active', cancelReason: undefined, retentionOffer: undefined }
          : sub,
      ),
    );
  }, []);

  const dismissCrm = useCallback((id: string) => {
    dismissCrmMessage(id);
    setCrmMessages([...getActiveCrmMessages()]);
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        cart,
        subscriptions,
        orders,
        userContext,
        trackedEvents,
        crmMessages,
        cartCount,
        cartTotal,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        completeDemoOrder,
        updateSubscriptionCycle,
        applyRetentionOffer,
        cancelSubscription,
        reactivateSubscription,
        dismissCrm,
        refreshUserContext,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
