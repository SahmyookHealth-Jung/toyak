'use client';

import React, { createContext, useContext, useEffect, useCallback, useSyncExternalStore } from 'react';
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
  createId,
  createPersistentStore,
  getDemoUserContext,
  getTrackedEvents,
  initAnalytics,
  subscribeEventUpdates,
  trackEvent,
} from '@/lib/analytics/tracker';
import {
  dismissCrmMessage,
  getActiveCrmMessages,
  getCrmLogs,
  subscribeCrmUpdates,
  triggerCrmScenario,
  type CrmLogEntry,
} from '@/lib/crm/engine';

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

// Stable server snapshot constants (module-level so useSyncExternalStore never loops)
const SERVER_CART: CartItem[] = [];
const SERVER_ORDERS: OrderRecord[] = [];
const SERVER_EVENTS: TrackedEventRecord[] = [];
const SERVER_CRM_MESSAGES: CrmMessage[] = [];
const SERVER_CRM_LOGS: CrmLogEntry[] = [];
const SERVER_USER_CONTEXT: DemoUserContext = {
  userId: 'usr_demo',
  sessionId: 'ses_demo',
  abGroup: 'A',
  healthTags: [],
  utmSource: 'direct',
};

const cartStore = createPersistentStore<CartItem[]>({
  key: 'toyak_cart_v2',
  fallback: SERVER_CART,
  parse: (raw) => (Array.isArray(raw) ? (raw as CartItem[]) : null),
});

const subsStore = createPersistentStore<Subscription[]>({
  key: 'toyak_subs_v2',
  fallback: INITIAL_SUBSCRIPTIONS,
  parse: (raw) => (Array.isArray(raw) ? (raw as Subscription[]) : null),
});

const ordersStore = createPersistentStore<OrderRecord[]>({
  key: 'toyak_orders_v2',
  fallback: SERVER_ORDERS,
  parse: (raw) => (Array.isArray(raw) ? (raw as OrderRecord[]) : null),
});

const getServerCart = () => SERVER_CART;
const getServerSubs = () => INITIAL_SUBSCRIPTIONS;
const getServerOrders = () => SERVER_ORDERS;
const getServerUserContext = () => SERVER_USER_CONTEXT;
const getServerEvents = () => SERVER_EVENTS;
const getServerCrmMessages = () => SERVER_CRM_MESSAGES;
const getServerCrmLogs = () => SERVER_CRM_LOGS;

export interface AnalyticsItem {
  item_id: string;
  item_name: string;
  item_category: string;
  item_variant: PurchaseType;
  price: number;
  quantity: number;
}

/** GA4 표준 전자상거래 items 배열 변환 (begin_checkout · purchase 공용) */
export function toAnalyticsItems(items: CartItem[]): AnalyticsItem[] {
  return items.map((item) => ({
    item_id: item.productId,
    item_name: item.productName,
    item_category: getProductById(item.productId)?.category ?? '건강기능식품',
    item_variant: item.purchaseType,
    price: item.unitPrice,
    quantity: item.quantity,
  }));
}

/** 배송 1회당 금액(monthlyPrice)을 30일 기준 MRR로 환산 */
export function calculateSubscriptionMrr(
  cyclePrice: number,
  cycleDays: SubscriptionCycleDays,
): number {
  return Math.round((cyclePrice * 30) / cycleDays);
}

function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToDate(base: Date, days: number): string {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return formatIsoDate(next);
}

function addMonthsToIsoDate(isoDate: string, months: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return addDaysToDate(new Date(), months * 30);
  }
  const [y, m, d] = parts;
  const target = new Date(y, m - 1 + months, d);
  // Handle month-end overflow (e.g. Jan 31 + 1 month -> Feb 28)
  if (target.getDate() !== d) {
    target.setDate(0);
  }
  return formatIsoDate(target);
}

interface StoreContextValue {
  cart: CartItem[];
  subscriptions: Subscription[];
  orders: OrderRecord[];
  userContext: DemoUserContext;
  trackedEvents: TrackedEventRecord[];
  crmMessages: CrmMessage[];
  crmLogs: CrmLogEntry[];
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
  pauseSubscription: (subId: string) => void;
  applyRetentionOffer: (subId: string, offerType: RetentionOfferType) => void;
  cancelSubscription: (subId: string, reason: CancelReason) => Promise<CrmMessage | null>;
  reactivateSubscription: (subId: string) => void;
  dismissCrm: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const cart = useSyncExternalStore(cartStore.subscribe, cartStore.get, getServerCart);
  const subscriptions = useSyncExternalStore(subsStore.subscribe, subsStore.get, getServerSubs);
  const orders = useSyncExternalStore(ordersStore.subscribe, ordersStore.get, getServerOrders);
  const userContext = useSyncExternalStore(
    subscribeEventUpdates,
    getDemoUserContext,
    getServerUserContext,
  );
  const trackedEvents = useSyncExternalStore(
    subscribeEventUpdates,
    getTrackedEvents,
    getServerEvents,
  );
  const crmMessages = useSyncExternalStore(
    subscribeCrmUpdates,
    getActiveCrmMessages,
    getServerCrmMessages,
  );
  const crmLogs = useSyncExternalStore(subscribeCrmUpdates, getCrmLogs, getServerCrmLogs);

  useEffect(() => {
    initAnalytics();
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

      cartStore.update((prev) => {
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
      cartStore.update((prev) =>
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
    cartStore.update((prev) =>
      prev.filter((i) => !(i.productId === productId && i.purchaseType === purchaseType)),
    );
  }, []);

  const clearCart = useCallback(() => {
    cartStore.update(() => []);
  }, []);

  const completeDemoOrder = useCallback((couponCode?: string, discountAmount = 0): OrderRecord => {
    const currentCart = cartStore.get();
    const ctx = getDemoUserContext();
    const now = new Date();
    const subtotal = currentCart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const isSubscription = currentCart.some((item) => item.purchaseType === 'subscription');
    const shippingFee = isSubscription || subtotal >= 50000 ? 0 : 3000;
    const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount);

    const order: OrderRecord = {
      id: createId('ord'),
      userId: ctx.userId,
      items: [...currentCart],
      subtotal,
      discountAmount,
      totalAmount,
      couponCode,
      isSubscription,
      createdAt: now.toISOString(),
    };

    ordersStore.update((prev) => [order, ...prev]);

    const newSubs: Subscription[] = currentCart
      .filter((i) => i.purchaseType === 'subscription')
      .map((i) => {
        const cyclePrice = i.unitPrice * i.quantity;
        return {
          id: createId('sub'),
          productId: i.productId,
          productName: i.quantity > 1 ? `${i.productName} ×${i.quantity}` : i.productName,
          monthlyPrice: cyclePrice,
          cycleDays: i.cycleDays,
          status: 'active',
          subMonths: 1,
          ltvAmount: cyclePrice,
          nextBillingDate: addDaysToDate(now, i.cycleDays),
        };
      });

    if (newSubs.length > 0) {
      subsStore.update((prev) => [...newSubs, ...prev]);
    }

    void trackEvent('purchase', {
      transaction_id: order.id,
      value: totalAmount,
      discount_amount: discountAmount,
      is_subscription: isSubscription,
      item_count: currentCart.reduce((s, i) => s + i.quantity, 0),
      currency: 'KRW',
      items: toAnalyticsItems(currentCart),
    });

    cartStore.update(() => []);
    return order;
  }, []);

  const updateSubscriptionCycle = useCallback(
    (subId: string, afterDays: SubscriptionCycleDays) => {
      const target = subsStore.get().find((s) => s.id === subId);
      if (!target || target.cycleDays === afterDays) return;

      subsStore.update((prev) =>
        prev.map((sub) => (sub.id === subId ? { ...sub, cycleDays: afterDays } : sub)),
      );

      void trackEvent('subscription_cycle_changed', {
        subscription_id: target.id,
        before_days: target.cycleDays,
        after_days: afterDays,
      });
    },
    [],
  );

  const pauseSubscription = useCallback((subId: string) => {
    const target = subsStore.get().find((s) => s.id === subId);
    if (!target || target.status !== 'active') return;

    subsStore.update((prev) =>
      prev.map((sub) =>
        sub.id === subId
          ? {
              ...sub,
              status: 'paused',
              nextBillingDate: addMonthsToIsoDate(sub.nextBillingDate, 1),
            }
          : sub,
      ),
    );
  }, []);

  const applyRetentionOffer = useCallback((subId: string, offerType: RetentionOfferType) => {
    const target = subsStore.get().find((s) => s.id === subId);
    if (!target) return;

    subsStore.update((prev) =>
      prev.map((sub) =>
        sub.id === subId
          ? {
              ...sub,
              status: offerType === 'pause_1m' ? 'paused' : 'active',
              retentionOffer: offerType,
              nextBillingDate:
                offerType === 'pause_1m'
                  ? addMonthsToIsoDate(sub.nextBillingDate, 1)
                  : sub.nextBillingDate,
            }
          : sub,
      ),
    );

    void trackEvent('retention_offer_accepted', {
      subscription_id: target.id,
      offer_type: offerType,
      saved_mrr: calculateSubscriptionMrr(target.monthlyPrice, target.cycleDays),
    });
  }, []);

  const cancelSubscription = useCallback(
    (subId: string, reason: CancelReason): Promise<CrmMessage | null> => {
      const target = subsStore.get().find((s) => s.id === subId);
      if (!target) return Promise.resolve(null);
      const ctx = getDemoUserContext();

      subsStore.update((prev) =>
        prev.map((sub) =>
          sub.id === subId ? { ...sub, status: 'canceled', cancelReason: reason } : sub,
        ),
      );

      void trackEvent('subscription_canceled', {
        subscription_id: target.id,
        reason,
        lost_mrr: calculateSubscriptionMrr(target.monthlyPrice, target.cycleDays),
        ltv_amount: target.ltvAmount,
      });

      return triggerCrmScenario('camp_churn_defense', ctx, {
        subscriptionId: target.id,
        productName: target.productName,
        reason,
        subMonths: target.subMonths,
        ltvAmount: target.ltvAmount,
      });
    },
    [],
  );

  const reactivateSubscription = useCallback((subId: string) => {
    subsStore.update((prev) =>
      prev.map((sub) =>
        sub.id === subId
          ? { ...sub, status: 'active', cancelReason: undefined, retentionOffer: undefined }
          : sub,
      ),
    );
  }, []);

  const dismissCrm = useCallback((id: string) => {
    dismissCrmMessage(id);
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
        crmLogs,
        cartCount,
        cartTotal,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        completeDemoOrder,
        updateSubscriptionCycle,
        pauseSubscription,
        applyRetentionOffer,
        cancelSubscription,
        reactivateSubscription,
        dismissCrm,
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
