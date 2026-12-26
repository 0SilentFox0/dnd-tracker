import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { MAX_WORLD_MAPS } from '@/lib/constants/campaign/world';
import { MAX_TRACKS_PER_CAMPAIGN } from '@/lib/constants/media/music';
import { MAX_DECKS_PER_CAMPAIGN } from '@/lib/constants/media/show';
import { MAX_LIBRARY_SOUNDS } from '@/lib/constants/media/soundboard';

export const PLAN_IDS = ['free', 'hero', 'legend'] as const;

export type PlanId = (typeof PLAN_IDS)[number];

export const PAID_PLAN_IDS = ['hero', 'legend'] as const;

export type PaidPlanId = (typeof PAID_PLAN_IDS)[number];

export const BILLING_INTERVALS = ['month', 'year'] as const;

export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export const PLAN_RANK: Record<PlanId, number> = {
    free: 0,
    hero: 1,
    legend: 2,
};

export const PLAN_LIMIT_KEYS = [
    'campaigns',
    'players',
    'worldMaps',
    'battleMaps',
    'tracks',
    'decks',
    'sounds',
] as const;

export type PlanLimitKey = (typeof PLAN_LIMIT_KEYS)[number];

export type PlanLimits = Record<PlanLimitKey, number>;

const MAX_PLAN_CAPS = {
    worldMaps: MAX_WORLD_MAPS,
    battleMaps: MAP_LIMITS.maxPerCampaign,
    tracks: MAX_TRACKS_PER_CAMPAIGN,
    decks: MAX_DECKS_PER_CAMPAIGN,
    sounds: MAX_LIBRARY_SOUNDS,
} as const;

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
    free: {
        campaigns: 1,
        players: 7,
        worldMaps: 3,
        battleMaps: 10,
        tracks: 20,
        decks: 5,
        sounds: 30,
    },
    hero: { campaigns: 5, players: 10, ...MAX_PLAN_CAPS },
    legend: { campaigns: 25, players: 15, ...MAX_PLAN_CAPS },
};

export const UNLIMITED = Number.MAX_SAFE_INTEGER;

export const BILLING_MODES = ['off', 'admins', 'on'] as const;

export type BillingMode = (typeof BILLING_MODES)[number];

/** Pre-billing production access: old caps, one owned campaign, players unlimited. */
export const OPEN_LIMITS: PlanLimits = {
    campaigns: 1,
    players: UNLIMITED,
    ...MAX_PLAN_CAPS,
};

export const PLAN_FEATURE_KEYS = [
    'customDice',
    'aiAssistant',
    'aiImages',
    'mcpTokens',
    'templatePublish',
    'callVoice',
    'callVideo',
] as const;

export type PlanFeature = (typeof PLAN_FEATURE_KEYS)[number];

export const PLAN_FEATURES: Record<PlanId, Record<PlanFeature, boolean>> = {
    free: {
        customDice: false,
        aiAssistant: false,
        aiImages: false,
        mcpTokens: false,
        templatePublish: false,
        callVoice: true,
        callVideo: false,
    },
    hero: {
        customDice: true,
        aiAssistant: true,
        aiImages: false,
        mcpTokens: false,
        templatePublish: false,
        callVoice: true,
        callVideo: false,
    },
    legend: {
        customDice: true,
        aiAssistant: true,
        aiImages: true,
        mcpTokens: true,
        templatePublish: true,
        callVoice: true,
        callVideo: true,
    },
};

export const OPEN_FEATURES: Record<PlanFeature, boolean> = {
    customDice: true,
    aiAssistant: true,
    aiImages: true,
    mcpTokens: true,
    templatePublish: true,
    callVoice: true,
    callVideo: true,
};

export const TRIAL_PLAN: PaidPlanId = 'hero';

export const TRIAL_DAYS = 14;

export const PAST_DUE_GRACE_DAYS = 7;

export const ACTIVE_RENEWAL_GRACE_DAYS = 2;

export const ACTIVE_SUBSCRIPTION_STATUSES = [
    'active',
    'trialing',
    'past_due',
] as const;

export type SubscriptionStatus =
    | (typeof ACTIVE_SUBSCRIPTION_STATUSES)[number]
    | 'canceled'
    | 'incomplete'
    | 'incomplete_expired'
    | 'unpaid'
    | 'paused';

export const PRICE_CURRENCIES = ['eur', 'usd', 'pln'] as const;

export type PriceCurrency = (typeof PRICE_CURRENCIES)[number];

export const parsePriceCurrency = (
    value: string | null | undefined
): PriceCurrency | null =>
    (PRICE_CURRENCIES as readonly string[]).includes(value ?? '')
        ? (value as PriceCurrency)
        : null;

/** Minor units; EUR is the base currency, the others are Stripe `currency_options`. */
export const PLAN_PRICES: Record<
    PaidPlanId,
    Record<BillingInterval, Record<PriceCurrency, number>>
> = {
    hero: {
        month: { eur: 1500, usd: 1500, pln: 5999 },
        year: { eur: 14900, usd: 14900, pln: 59900 },
    },
    legend: {
        month: { eur: 2500, usd: 2500, pln: 9999 },
        year: { eur: 24900, usd: 24900, pln: 99900 },
    },
};

export type PriceLookupKey = `${PaidPlanId}_${'monthly' | 'yearly'}`;

export function priceLookupKey(
    plan: PaidPlanId,
    interval: BillingInterval
): PriceLookupKey {
    return `${plan}_${interval === 'month' ? 'monthly' : 'yearly'}`;
}

export function parsePriceLookupKey(
    key: string | null | undefined
): { plan: PaidPlanId; interval: BillingInterval } | null {
    for (const plan of PAID_PLAN_IDS)
        for (const interval of BILLING_INTERVALS)
            if (priceLookupKey(plan, interval) === key)
                return { plan, interval };

    return null;
}
