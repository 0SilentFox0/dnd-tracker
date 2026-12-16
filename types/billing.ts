import type {
    BillingInterval,
    PaidPlanId,
    PlanId,
    PlanLimits,
    PriceCurrency,
} from '@/lib/constants/plans';

export interface BillingState {
    plan: PlanId;
    status: string | null;
    interval: BillingInterval | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    trialUsed: boolean;
    isAdmin: boolean;
    currency: PriceCurrency | null;
    limits: PlanLimits;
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
