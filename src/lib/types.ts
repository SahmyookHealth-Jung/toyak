// Shared Contract between Antigravity (UI) and Claude Code (Analytics/CRM/Data Logic)
// Do NOT rename exported types without updating both sides.

export type HealthTag = 'fatigue' | 'eye' | 'gut' | 'sleep' | 'immunity';

export const HEALTH_TAG_LABELS: Record<HealthTag, string> = {
  fatigue: '피로·활력',
  eye: '눈 건강',
  gut: '장 건강',
  sleep: '수면·스트레스',
  immunity: '면역·기초',
};

export interface Product {
  id: string;
  name: string;
  subtitle: string;
  category: string;
  healthTags: HealthTag[];
  oneTimePrice: number;
  subscriptionPrice: number;
  description: string;
  keyIngredients: string[];
  rating: number;
  reviewCount: number;
  badge?: string | null;
}

export type PurchaseType = 'one_time' | 'subscription';
export type SubscriptionCycleDays = 30 | 60;

export interface CartItem {
  productId: string;
  productName: string;
  purchaseType: PurchaseType;
  cycleDays: SubscriptionCycleDays;
  quantity: number;
  unitPrice: number;
}

export type CancelReason = 'price' | 'leftover' | 'effect' | 'other';
export type RetentionOfferType = 'pause_1m' | 'discount_20';

export interface Subscription {
  id: string;
  productId: string;
  productName: string;
  monthlyPrice: number;
  cycleDays: SubscriptionCycleDays;
  status: 'active' | 'paused' | 'canceled';
  subMonths: number;
  ltvAmount: number;
  nextBillingDate: string;
  cancelReason?: CancelReason;
  retentionOffer?: RetentionOfferType;
}

export interface OrderRecord {
  id: string;
  userId: string;
  items: CartItem[];
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  couponCode?: string;
  isSubscription: boolean;
  createdAt: string;
}

export type AbGroup = 'A' | 'B';

export interface DemoUserContext {
  userId: string;
  sessionId: string;
  abGroup: AbGroup;
  healthTags: HealthTag[];
  utmSource: string;
}

export type EventName =
  | 'quiz_started'
  | 'quiz_step_completed'
  | 'quiz_completed'
  | 'view_item'
  | 'select_purchase_type'
  | 'add_to_cart'
  | 'begin_checkout'
  | 'apply_coupon'
  | 'purchase'
  | 'subscription_cycle_changed'
  | 'cancel_intent_clicked'
  | 'cancel_reason_selected'
  | 'retention_offer_accepted'
  | 'subscription_canceled'
  | 'crm_message_triggered'
  | 'crm_message_clicked';

export interface QaBugFlags {
  duplicatePurchase: boolean;
  stringPrice: boolean;
  missingParam: boolean;
}

export interface QaWarning {
  code: 'duplicate_purchase' | 'string_price' | 'missing_param';
  field: string;
  message: string;
}

export interface TrackedEventRecord {
  id: string;
  eventName: EventName;
  userId: string;
  sessionId: string;
  abGroup: AbGroup;
  pagePath: string;
  timestamp: string;
  properties: Record<string, unknown>;
  qaWarnings: QaWarning[];
  targets: {
    dataLayer: boolean;
    amplitude: boolean;
    supabase: boolean;
  };
}

export type CrmCampaignId =
  | 'camp_quiz_nudge'
  | 'camp_cart_ab'
  | 'camp_churn_defense';

export interface CrmMessage {
  id: string;
  campaignId: CrmCampaignId;
  abGroup: AbGroup;
  channel: 'in_app' | 'webhook';
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  couponCode?: string;
  createdAt: string;
  webhookDispatched?: boolean;
}
