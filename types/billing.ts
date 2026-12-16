import type {
    BillingInterval,
    PaidPlanId,
    PlanFeature,
    PlanId,
    PlanLimits,
    PriceCurrency,
} from '@/lib/constants/plans';
import type { PlanSource } from '@/lib/utils/billing/plan';

export interface BillingState {
    plan: PlanId;
    source: PlanSource;
    grant: { plan: PaidPlanId; expiresAt: string | null } | null;
    status: string | null;
    interval: BillingInterval | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    trialUsed: boolean;
    isAdmin: boolean;
    currency: PriceCurrency | null;
    mode: 'off' | 'on';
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
