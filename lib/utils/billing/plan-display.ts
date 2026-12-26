import {
    type BillingInterval,
    type PaidPlanId,
    PLAN_FEATURE_KEYS,
    PLAN_FEATURES,
    PLAN_IDS,
    PLAN_LIMITS,
    PLAN_PRICES,
    type PlanFeature,
    type PlanId,
    type PlanLimitKey,
    type PriceCurrency,
} from '@/lib/constants/platform/plans';
import type { BillingState } from '@/types/platform/billing';

const HEADLINE_LIMITS = ['campaigns', 'players'] as const;

export type PlanPerk =
    | { kind: 'limit'; key: (typeof HEADLINE_LIMITS)[number]; value: number }
    | { kind: 'feature'; key: PlanFeature }
    | { kind: 'baseline'; key: 'customDice' };

/** Card differentiators: headline limits plus the features the previous plan lacks. */
export function planHighlights(plan: PlanId): {
    inherits: PlanId | null;
    perks: PlanPerk[];
} {
    const index = PLAN_IDS.indexOf(plan);

    const previous = index > 0 ? PLAN_IDS[index - 1] : null;

    const limits = HEADLINE_LIMITS.map(
        (key): PlanPerk => ({ kind: 'limit', key, value: PLAN_LIMITS[plan][key] })
    );

    const features = PLAN_FEATURE_KEYS.filter(
        (key) =>
            PLAN_FEATURES[plan][key] &&
            !(previous && PLAN_FEATURES[previous][key])
    ).map((key): PlanPerk => ({ kind: 'feature', key }));

    const baseline: PlanPerk[] =
        !previous && !PLAN_FEATURES[plan].customDice
            ? [{ kind: 'baseline', key: 'customDice' }]
            : [];

    return { inherits: previous, perks: [...limits, ...features, ...baseline] };
}

export type CompareRow =
    | { kind: 'limit'; key: PlanLimitKey }
    | { kind: 'feature'; key: PlanFeature };

export const COMPARE_SECTIONS: readonly {
    id: 'game' | 'storage' | 'ai' | 'sharing';
    rows: readonly CompareRow[];
}[] = [
    {
        id: 'game',
        rows: [
            { kind: 'limit', key: 'campaigns' },
            { kind: 'limit', key: 'players' },
            { kind: 'feature', key: 'customDice' },
            { kind: 'feature', key: 'callVoice' },
            { kind: 'feature', key: 'callVideo' },
        ],
    },
    {
        id: 'storage',
        rows: [
            { kind: 'limit', key: 'worldMaps' },
            { kind: 'limit', key: 'battleMaps' },
            { kind: 'limit', key: 'tracks' },
            { kind: 'limit', key: 'decks' },
            { kind: 'limit', key: 'sounds' },
        ],
    },
    {
        id: 'ai',
        rows: [
            { kind: 'feature', key: 'aiAssistant' },
            { kind: 'feature', key: 'aiImages' },
            { kind: 'feature', key: 'mcpTokens' },
        ],
    },
    { id: 'sharing', rows: [{ kind: 'feature', key: 'templatePublish' }] },
];

export const compareValue = (
    plan: PlanId,
    row: CompareRow
): number | boolean =>
    row.kind === 'limit' ? PLAN_LIMITS[plan][row.key] : PLAN_FEATURES[plan][row.key];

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

export type StatusLine = {
    key:
        | 'admin'
        | 'grantedUntil'
        | 'grantedForever'
        | 'open'
        | 'free'
        | 'cancelsOn'
        | 'trialing'
        | 'active';
    /** ISO date the message refers to */
    date: string | null;
};

export function statusKey(
    billing: Pick<
        BillingState,
        | 'source'
        | 'grant'
        | 'mode'
        | 'cancelAtPeriodEnd'
        | 'status'
        | 'currentPeriodEnd'
    >,
    paid: boolean
): StatusLine {
    const periodEnd = billing.currentPeriodEnd;

    if (billing.source === 'admin') return { key: 'admin', date: null };

    if (billing.source === 'grant' && billing.grant)
        return billing.grant.expiresAt
            ? { key: 'grantedUntil', date: billing.grant.expiresAt }
            : { key: 'grantedForever', date: null };

    if (billing.mode === 'off') return { key: 'open', date: null };

    if (!paid) return { key: 'free', date: null };

    if (billing.cancelAtPeriodEnd) return { key: 'cancelsOn', date: periodEnd };

    if (billing.status === 'trialing') return { key: 'trialing', date: periodEnd };

    return { key: 'active', date: periodEnd };
}
