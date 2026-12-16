import { describe, expect, it } from 'vitest';

import { PLAN_FEATURE_KEYS, PLAN_LIMIT_KEYS } from '@/lib/constants/plans';
import {
    currencyForTimeZone,
    planPerks,
    yearlySavedMonths,
} from '@/lib/utils/billing/plan-display';

describe('planPerks', () => {
    it('lists every limit and only the enabled features', () => {
        const free = planPerks('free');

        expect(free.filter((p) => p.kind === 'limit')).toHaveLength(
            PLAN_LIMIT_KEYS.length
        );
        expect(free.filter((p) => p.kind === 'feature')).toHaveLength(0);

        const legend = planPerks('legend');

        expect(legend.filter((p) => p.kind === 'feature')).toHaveLength(
            PLAN_FEATURE_KEYS.length
        );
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
