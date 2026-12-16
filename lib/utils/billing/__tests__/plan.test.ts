import { describe, expect, it } from 'vitest';

import { effectivePlan, hasFeature, limitsOf, resolvePlan } from '../plan';

import { PAST_DUE_GRACE_DAYS, PLAN_LIMITS } from '@/lib/constants/plans';
import { DAY_MS } from '@/lib/constants/time';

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

    it('ignores an active subscription whose period ended', () => {
        expect(resolvePlan([sub('hero', 'active', past)], now)).toBe('free');
    });

    it('keeps past_due within the grace window after the period end', () => {
        const recent = new Date(now.getTime() - (PAST_DUE_GRACE_DAYS - 1) * DAY_MS);

        expect(resolvePlan([sub('hero', 'past_due', recent)], now)).toBe('hero');
    });

    it('drops past_due once the grace window has passed', () => {
        const stale = new Date(now.getTime() - (PAST_DUE_GRACE_DAYS + 1) * DAY_MS);

        expect(resolvePlan([sub('hero', 'past_due', stale)], now)).toBe('free');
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
