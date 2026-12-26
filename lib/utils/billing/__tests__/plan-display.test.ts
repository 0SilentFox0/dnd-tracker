import { describe, expect, it } from 'vitest';

import {
    PLAN_FEATURE_KEYS,
    PLAN_LIMIT_KEYS,
    PLAN_LIMITS,
} from '@/lib/constants/platform/plans';
import {
    COMPARE_SECTIONS,
    compareValue,
    currencyForTimeZone,
    planHighlights,
    priceMajor,
    statusKey,
    yearlySavedMonths,
} from '@/lib/utils/billing/plan-display';

describe('planHighlights', () => {
    it('shows headline limits and a baseline for the first plan', () => {
        const free = planHighlights('free');

        expect(free.inherits).toBeNull();
        expect(free.perks.map((p) => `${p.kind}:${p.key}`)).toEqual([
            'limit:campaigns',
            'limit:players',
            'feature:callVoice',
            'baseline:customDice',
        ]);
    });

    it('lists only the features new relative to the previous plan', () => {
        const legend = planHighlights('legend');

        expect(legend.inherits).toBe('hero');
        expect(
            legend.perks.filter((p) => p.kind === 'feature').map((p) => p.key)
        ).toEqual(['aiImages', 'mcpTokens', 'templatePublish', 'callVideo']);
        expect(planHighlights('hero').perks).toContainEqual({
            kind: 'feature',
            key: 'aiAssistant',
        });
    });
});

describe('compare table', () => {
    it('covers every limit and feature exactly once', () => {
        const rows = COMPARE_SECTIONS.flatMap((s) => s.rows);

        expect(rows.filter((r) => r.kind === 'limit').map((r) => r.key).sort()).toEqual(
            [...PLAN_LIMIT_KEYS].sort()
        );
        expect(rows.filter((r) => r.kind === 'feature').map((r) => r.key).sort()).toEqual(
            [...PLAN_FEATURE_KEYS].sort()
        );
    });

    it('lists the call features in the game section with voice on every plan', () => {
        const game = COMPARE_SECTIONS.flatMap((s) =>
            s.id === 'game' ? s.rows : []
        );

        const voice = { kind: 'feature', key: 'callVoice' } as const;

        const video = { kind: 'feature', key: 'callVideo' } as const;

        expect(game).toContainEqual(voice);
        expect(game).toContainEqual(video);
        expect([
            compareValue('free', voice),
            compareValue('hero', voice),
            compareValue('hero', video),
            compareValue('legend', voice),
            compareValue('legend', video),
        ]).toEqual([true, true, false, true, true]);
    });

    it('reads values from the plan constants', () => {
        expect(compareValue('hero', { kind: 'limit', key: 'campaigns' })).toBe(
            PLAN_LIMITS.hero.campaigns
        );
        expect(compareValue('free', { kind: 'feature', key: 'aiImages' })).toBe(false);
    });
});

describe('currencyForTimeZone', () => {
    it('maps zones to display currencies', () => {
        expect(currencyForTimeZone('Europe/Warsaw')).toBe('pln');
        expect(currencyForTimeZone('America/New_York')).toBe('usd');
        expect(currencyForTimeZone('Europe/Kyiv')).toBe('eur');
        expect(currencyForTimeZone(undefined)).toBe('eur');
    });
});

describe('yearlySavedMonths', () => {
    it('is two free months on the paid plans', () => {
        expect(yearlySavedMonths('hero', 'eur')).toBe(2);
        expect(yearlySavedMonths('legend', 'eur')).toBe(2);
    });
});

describe('statusKey', () => {
    const base = {
        source: 'subscription',
        grant: null,
        mode: 'on',
        cancelAtPeriodEnd: false,
        status: 'active',
        currentPeriodEnd: '2027-01-01T00:00:00.000Z',
    } as const;

    it.each([
        [{ source: 'admin' }, true, 'admin'],
        [
            { source: 'grant', grant: { plan: 'hero', expiresAt: '2027-02-01T00:00:00.000Z' } },
            false,
            'grantedUntil',
        ],
        [{ source: 'grant', grant: { plan: 'hero', expiresAt: null } }, false, 'grantedForever'],
        [{ mode: 'off' }, false, 'open'],
        [{ source: 'free', status: null }, false, 'free'],
        [{ cancelAtPeriodEnd: true }, true, 'cancelsOn'],
        [{ status: 'trialing' }, true, 'trialing'],
        [{}, true, 'active'],
    ] as const)('%j paid=%s -> %s', (patch, paid, key) => {
        expect(statusKey({ ...base, ...patch } as never, paid).key).toBe(key);
    });

    it('carries the grant expiry or the period end', () => {
        expect(statusKey(base as never, true).date).toBe(base.currentPeriodEnd);
    });
});

describe('priceMajor', () => {
    it('shows the Legend price in every currency', () => {
        expect(priceMajor('legend', 'month', 'eur')).toBe(25);
        expect(priceMajor('legend', 'year', 'eur')).toBe(249);
        expect(priceMajor('legend', 'month', 'usd')).toBe(25);
        expect(priceMajor('legend', 'year', 'usd')).toBe(249);
        expect(priceMajor('legend', 'month', 'pln')).toBe(99.99);
        expect(priceMajor('legend', 'year', 'pln')).toBe(999);
    });
});
