import type {
    BillingInterval,
    PaidPlanId,
    PlanId,
    PlanLimits,
} from '@/lib/constants/plans';

export interface BillingState {
    plan: PlanId;
    status: string | null;
    interval: BillingInterval | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    trialUsed: boolean;
    limits: PlanLimits;
    usage: { campaigns: number };
}

export interface CheckoutRequest {
    plan: PaidPlanId;
    interval: BillingInterval;
}

export interface BillingRedirect {
    url: string;
}
