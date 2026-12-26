import type {
    BillingInterval,
    BillingMode,
    PaidPlanId,
    PlanFeature,
    PlanId,
    PlanLimits,
    PriceCurrency,
    SubscriptionStatus,
} from '@/lib/constants/platform/plans';
import type { PlanSource } from '@/lib/utils/billing/plan';

export interface BillingState {
    plan: PlanId;
    source: PlanSource;
    grant: { plan: PaidPlanId; expiresAt: string | null } | null;
    status: SubscriptionStatus | null;
    interval: BillingInterval | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    trialUsed: boolean;
    isAdmin: boolean;
    currency: PriceCurrency | null;
    mode: Exclude<BillingMode, 'admins'>;
    limits: PlanLimits;
    features: Record<PlanFeature, boolean>;
    usage: { campaigns: number };
}

export interface CheckoutRequest {
    plan: PaidPlanId;
    interval: BillingInterval;
    currency: PriceCurrency;
}

export interface BillingRedirect {
    url: string;
}
