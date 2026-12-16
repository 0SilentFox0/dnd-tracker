import {
    type BillingInterval,
    PAID_PLAN_IDS,
    type PaidPlanId,
    PLAN_FEATURE_KEYS,
    PLAN_FEATURES,
    PLAN_LIMIT_KEYS,
    PLAN_LIMITS,
    PLAN_PRICES,
    type PlanFeature,
    type PlanId,
    type PlanLimitKey,
    type PriceCurrency,
} from '@/lib/constants/plans';

export type PlanPerk =
    | { kind: 'limit'; key: PlanLimitKey; value: number }
    | { kind: 'feature'; key: PlanFeature };

export function planPerks(plan: PlanId): PlanPerk[] {
    const limits = PLAN_LIMIT_KEYS.map(
        (key): PlanPerk => ({ kind: 'limit', key, value: PLAN_LIMITS[plan][key] })
    );

    const features = PLAN_FEATURE_KEYS.filter(
        (key) => PLAN_FEATURES[plan][key]
    ).map((key): PlanPerk => ({ kind: 'feature', key }));

    return [...limits, ...features];
}

export const isPaidPlan = (plan: PlanId): plan is PaidPlanId =>
    (PAID_PLAN_IDS as readonly string[]).includes(plan);

/** Default display currency; the page sends the shown one to Checkout unless the customer already has one. */
export function currencyForTimeZone(timeZone: string | undefined): PriceCurrency {
    if (timeZone === 'Europe/Warsaw') return 'pln';

    if (timeZone?.startsWith('America/')) return 'usd';

    return 'eur';
}

export const priceMajor = (
    plan: PaidPlanId,
    interval: BillingInterval,
    currency: PriceCurrency
): number => PLAN_PRICES[plan][interval][currency] / 100;

export function yearlySavedMonths(
    plan: PaidPlanId,
    currency: PriceCurrency
): number {
    const { month, year } = PLAN_PRICES[plan];

    return Math.floor((month[currency] * 12 - year[currency]) / month[currency]);
}
