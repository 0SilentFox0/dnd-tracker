import { describe, expect, it } from 'vitest';

import {
    PLAN_FEATURE_KEYS,
    PLAN_LIMIT_KEYS,
    PLAN_LIMITS,
} from '@/lib/constants/plans';
import {
    COMPARE_SECTIONS,
    compareValue,
    currencyForTimeZone,
    planHighlights,
    yearlySavedMonths,
} from '@/lib/utils/billing/plan-display';

describe('planHighlights', () => {
    it('shows headline limits and a baseline for the first plan', () => {
        const free = planHighlights('free');

        expect(free.inherits).toBeNull();
        expect(free.perks.map((p) => `${p.kind}:${p.key}`)).toEqual([
            'limit:campaigns',
            'limit:players',
            'baseline:customDice',
        ]);
    });

    it('lists only the features new relative to the previous plan', () => {
        const legend = planHighlights('legend');

        expect(legend.inherits).toBe('hero');
        expect(
            legend.perks.filter((p) => p.kind === 'feature').map((p) => p.key)
        ).toEqual(['aiImages', 'mcpTokens', 'templatePublish']);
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
