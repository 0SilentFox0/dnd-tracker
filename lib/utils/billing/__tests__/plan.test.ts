import { describe, expect, it } from 'vitest';

import {
    effectivePlan,
    hasFeature,
    limitsOf,
    resolveAccess,
    resolvePlan,
} from '../plan';

import { ACTIVE_RENEWAL_GRACE_DAYS, PAST_DUE_GRACE_DAYS, PLAN_LIMITS, UNLIMITED } from '@/lib/constants/platform/plans';
import { DAY_MS } from '@/lib/constants/platform/time';

const now = new Date('2026-12-16T00:00:00Z');

const future = new Date('2027-01-16T00:00:00Z');

const past = new Date('2026-12-01T00:00:00Z');

const sub = (plan: string, status: string, end = future) => ({
    plan,
    status,
    currentPeriodEnd: end,
});

describe('resolvePlan', () => {
    it('is free without subscriptions', () => {
        expect(resolvePlan([], now)).toBe('free');
    });

    it.each(['active', 'trialing', 'past_due'])('%s grants the plan', (s) => {
        expect(resolvePlan([sub('hero', s)], now)).toBe('hero');
    });

    it.each(['canceled', 'incomplete', 'incomplete_expired', 'unpaid'])(
        '%s is free',
        (s) => {
            expect(resolvePlan([sub('legend', s)], now)).toBe('free');
        }
    );

    it('picks the highest plan', () => {
        expect(
            resolvePlan([sub('hero', 'active'), sub('legend', 'trialing')], now)
        ).toBe('legend');
    });

    it('ignores an active subscription whose period ended long ago', () => {
        expect(resolvePlan([sub('hero', 'active', past)], now)).toBe('free');
    });

    it('keeps an active subscription briefly after the period end for a late renewal webhook', () => {
        const late = new Date(now.getTime() - 1 * DAY_MS);

        const stale = new Date(now.getTime() - (ACTIVE_RENEWAL_GRACE_DAYS + 1) * DAY_MS);

        expect(resolvePlan([sub('hero', 'active', late)], now)).toBe('hero');
        expect(resolvePlan([sub('hero', 'trialing', stale)], now)).toBe('free');
    });

    it('counts the past_due grace from the period start, not the advanced period end', () => {
        const start = new Date(now.getTime() - (PAST_DUE_GRACE_DAYS - 1) * DAY_MS);

        const old = new Date(now.getTime() - (PAST_DUE_GRACE_DAYS + 1) * DAY_MS);

        const end = new Date(now.getTime() + 20 * DAY_MS);

        expect(resolvePlan([{ ...sub('hero', 'past_due', end), currentPeriodStart: start }], now)).toBe('hero');
        expect(resolvePlan([{ ...sub('hero', 'past_due', end), currentPeriodStart: old }], now)).toBe('free');
    });

    it('falls back to the end minus one interval when the period start is unknown', () => {
        const monthly = { ...sub('hero', 'past_due', new Date(now.getTime() + 28 * DAY_MS)), interval: 'month' };

        const yearly = { ...monthly, interval: 'year' };

        expect(resolvePlan([monthly], now)).toBe('hero');
        expect(resolvePlan([{ ...monthly, currentPeriodEnd: new Date(now.getTime() + 10 * DAY_MS) }], now)).toBe('free');
        expect(resolvePlan([{ ...yearly, currentPeriodEnd: new Date(now.getTime() + 361 * DAY_MS) }], now)).toBe('hero');
        expect(resolvePlan([{ ...yearly, currentPeriodEnd: new Date(now.getTime() + 10 * DAY_MS) }], now)).toBe('free');
    });

    it('ignores unknown plans', () => {
        expect(resolvePlan([sub('platinum', 'active')], now)).toBe('free');
    });
});

describe('limitsOf / hasFeature', () => {
    it('returns the table values', () => {
        expect(limitsOf('free')).toBe(PLAN_LIMITS.free);
        expect(limitsOf('free').players).toBe(7);
        expect(limitsOf('hero').campaigns).toBe(5);
    });

    it('gates features by plan', () => {
        expect(hasFeature('free', 'customDice')).toBe(false);
        expect(hasFeature('hero', 'customDice')).toBe(true);
        expect(hasFeature('hero', 'aiImages')).toBe(false);
        expect(hasFeature('legend', 'templatePublish')).toBe(true);
        expect(hasFeature('free', 'callVoice')).toBe(true);
        expect(hasFeature('free', 'callVideo')).toBe(false);
        expect(hasFeature('hero', 'callVoice')).toBe(true);
        expect(hasFeature('hero', 'callVideo')).toBe(false);
        expect(hasFeature('legend', 'callVideo')).toBe(true);
    });
});

describe('effectivePlan', () => {
    const grant = (plan: string, expiresAt: Date | null = null) => ({
        plan,
        expiresAt,
    });

    it('is free without subscription and grant', () => {
        expect(effectivePlan([], null, now)).toEqual({
            plan: 'free',
            source: 'free',
        });
    });

    it('uses a grant without an end date', () => {
        expect(effectivePlan([], grant('legend'), now)).toEqual({
            plan: 'legend',
            source: 'grant',
        });
    });

    it('uses a grant until it expires, exclusive at the boundary', () => {
        expect(effectivePlan([], grant('hero', future), now).plan).toBe('hero');
        expect(effectivePlan([], grant('hero', now), now).plan).toBe('free');
        expect(effectivePlan([], grant('hero', past), now).plan).toBe('free');
    });

    it('lets the higher plan win', () => {
        expect(
            effectivePlan([sub('hero', 'active')], grant('legend'), now)
        ).toEqual({ plan: 'legend', source: 'grant' });
    });

    it('keeps the subscription when the grant is lower or equal', () => {
        expect(
            effectivePlan([sub('legend', 'active')], grant('hero'), now)
        ).toEqual({ plan: 'legend', source: 'subscription' });
        expect(
            effectivePlan([sub('hero', 'active')], grant('hero'), now)
        ).toEqual({ plan: 'hero', source: 'subscription' });
    });

    it('ignores an unknown grant plan', () => {
        expect(effectivePlan([], grant('free'), now).plan).toBe('free');
        expect(effectivePlan([], grant('gold'), now).plan).toBe('free');
    });
});

describe('resolveAccess', () => {
    const grant = (plan: string) => ({ plan, expiresAt: null });

    const access = (
        over: Partial<Parameters<typeof resolveAccess>[0]> = {}
    ) =>
        resolveAccess({
            mode: 'off',
            isAdmin: false,
            subscriptions: [],
            grant: null,
            now,
            ...over,
        });

    it('off: everyone gets the pre-billing access', () => {
        const a = access();

        expect(a).toMatchObject({ plan: 'free', source: 'free', billing: false });
        expect(a.limits.campaigns).toBe(1);
        expect(a.limits.players).toBe(UNLIMITED);
        expect(a.limits.worldMaps).toBe(PLAN_LIMITS.legend.worldMaps);
        expect(Object.values(a.features).every(Boolean)).toBe(true);
    });

    it('on: call features follow the plan', () => {
        const hero = access({ mode: 'on', grant: grant('hero') });

        expect(hero.features).toMatchObject({ callVoice: true, callVideo: false });
        expect(access({ mode: 'on' }).features).toMatchObject({
            callVoice: true,
            callVideo: false,
        });
        expect(access().features).toMatchObject({ callVoice: true, callVideo: true });
    });

    it('off: admin keeps the unlimited campaigns bypass', () => {
        const a = access({ isAdmin: true });

        expect(a).toMatchObject({ plan: 'legend', source: 'admin' });
        expect(a.limits.campaigns).toBe(UNLIMITED);
    });

    it('off: a grant or subscription raises limits per key, features stay open', () => {
        const granted = access({ grant: grant('legend') });

        expect(granted).toMatchObject({ plan: 'legend', source: 'grant' });
        expect(granted.limits.campaigns).toBe(25);
        expect(granted.limits.players).toBe(UNLIMITED);
        expect(access({ grant: grant('hero') }).limits.campaigns).toBe(5);
        expect(access({ subscriptions: [sub('hero', 'active')] }).limits.campaigns).toBe(5);
    });

    it('off: an expired grant is ignored', () => {
        const expired = { plan: 'legend', expiresAt: new Date('2026-01-01') };

        expect(access({ grant: expired }).limits.campaigns).toBe(1);
    });

    it('admins: only admins get real billing, without the legend bypass', () => {
        const admin = access({ mode: 'admins', isAdmin: true });

        expect(admin).toMatchObject({ plan: 'free', source: 'free', billing: true });
        expect(admin.limits).toEqual(PLAN_LIMITS.free);
        expect(admin.features.customDice).toBe(false);
        expect(
            access({ mode: 'admins', isAdmin: true, subscriptions: [sub('hero', 'active')] })
                .plan
        ).toBe('hero');
        expect(access({ mode: 'admins' })).toMatchObject({ billing: false });
        expect(access({ mode: 'admins' }).limits.campaigns).toBe(1);
    });

    it('on: real plans, admins bypass to legend', () => {
        expect(access({ mode: 'on' }).limits).toEqual(PLAN_LIMITS.free);
        expect(access({ mode: 'on', grant: grant('hero') })).toMatchObject({
            plan: 'hero',
            source: 'grant',
            billing: true,
        });
        expect(access({ mode: 'on', isAdmin: true })).toMatchObject({
            plan: 'legend',
            source: 'admin',
        });
    });

    it('limitsOf and hasFeature accept a plan id or an access', () => {
        expect(limitsOf('hero').campaigns).toBe(5);
        expect(limitsOf(access()).campaigns).toBe(1);
        expect(hasFeature('free', 'customDice')).toBe(false);
        expect(hasFeature(access(), 'customDice')).toBe(true);
    });
});
