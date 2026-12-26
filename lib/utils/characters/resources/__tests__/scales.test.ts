import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { resourcesEditSchema } from '@/lib/schemas/characters/out-of-combat';
import { daysCrossed } from '@/lib/utils/campaigns/game-clock';
import { editResources } from '@/lib/utils/characters/resources/edit';
import { logDataForPlayer } from '@/lib/utils/characters/resources/log-for-player';
import { ownerMayEdit } from '@/lib/utils/characters/resources/owner-edit';
import { applyRest } from '@/lib/utils/characters/resources/rest';
import {
    hideScales,
    keepOwnScales,
    recoverScales,
} from '@/lib/utils/characters/resources/scales';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

const scale = (id: string, over: object = {}) =>
    ScaleSchema.parse({
        id,
        name: id,
        enabled: true,
        color: SCALE_COLORS[0],
        appliesTo: 'all',
        min: -10,
        max: 10,
        start: 2,
        visibleTo: 'allies',
        keep: 'always',
        recovery: [
            { on: 'day', to: 1 },
            { on: 'longRest', to: 'start' },
        ],
        fear: false,
        thresholds: [],
        ...over,
    });

const rules: Ruleset = {
    ...DEFAULT_RULES,
    scales: { list: [scale('fatigue'), scale('secret', { visibleTo: 'dm' })] },
};

describe('recoverScales', () => {
    it('takes a step per day, from the own start of the hero', () => {
        const out = recoverScales({}, rules, 'day', 3, {
            ext: { scales: { fatigue: 4 } },
        });

        expect(out.scales).toEqual({ fatigue: 7, secret: 5 });
    });

    it('returns to the start on a long rest and stays within the bounds', () => {
        expect(
            recoverScales({ scales: { fatigue: -5 } }, rules, 'longRest')
                .scales?.fatigue
        ).toBe(2);
        expect(
            recoverScales({ scales: { fatigue: 9 } }, rules, 'day', 5).scales
                ?.fatigue
        ).toBe(10);
    });

    it('changes nothing for the dead or an event nobody listens to', () => {
        const dead = { dead: true, scales: { fatigue: 1 } };

        const live = { scales: { fatigue: 1 } };

        expect(recoverScales(dead, rules, 'day')).toBe(dead);
        expect(recoverScales(live, rules, 'session')).toBe(live);
    });

    it('keeps the scales through a rest of the base', () => {
        const rest = ruleSystemOf(rules).rest;

        const out = applyRest(
            'long',
            { scales: { fatigue: 5 } },
            { rest, rules, classes: [] }
        );

        expect(out.scales).toEqual({ fatigue: 5 });
    });

    it('keeps a negative number in the sheet', () => {
        expect(readResources({ scales: { fatigue: -5 } }).scales).toEqual({
            fatigue: -5,
        });
    });
});

describe('daysCrossed', () => {
    it.each([
        [0, 60, 0],
        [1400, 1500, 1],
        [0, 1440 * 3, 3],
        [0, 1440 * 100, 30],
        [2000, 100, 0],
    ])('from %i to %i', (before, after, days) => {
        expect(daysCrossed(before, after)).toBe(days);
    });
});

describe('editing and seeing scales', () => {
    it('is not the owner’s to do', () => {
        expect(ownerMayEdit({ scales: { fatigue: 1 } })).toBe(false);
        expect(
            resourcesEditSchema.safeParse({ scales: { fatigue: -5 } }).success
        ).toBe(true);
    });

    it('sets within the bounds, ignoring unknown scales, and survives a reset', () => {
        const scales = rules.scales.list;

        const out = editResources(
            {},
            { scales: { fatigue: 50, gone: 1 } },
            undefined,
            {},
            { scales }
        );

        expect(out.scales).toEqual({ fatigue: 10 });
        expect(editResources(out, { reset: true }).scales).toEqual({
            fatigue: 10,
        });
    });

    const stored = {
        resources: { hp: 3, scales: { fatigue: 1, secret: 4 } },
        characteristics: { ext: { scales: { secret: 2 }, morale: 1 } },
    };

    it('cuts the numbers of the DM scales from a row and from the log', () => {
        expect(hideScales(stored, rules)).toEqual({
            resources: { hp: 3, scales: { fatigue: 1 } },
            characteristics: { ext: { scales: {}, morale: 1 } },
        });
        expect(
            logDataForPlayer(
                { before: stored.resources, after: stored.resources },
                () => true,
                rules
            )
        ).toEqual({
            before: { hp: 3, scales: { fatigue: 1 } },
            after: { hp: 3, scales: { fatigue: 1 } },
        });
    });

    it('keeps the stored starts whatever a player sends', () => {
        expect(
            keepOwnScales(
                { ext: { scales: { fatigue: 9 } } },
                stored.characteristics
            )
        ).toEqual({ ext: { scales: { secret: 2 } } });
        expect(keepOwnScales({ ext: {} }, stored.characteristics)).toEqual({
            ext: { scales: { secret: 2 } },
        });
        expect(keepOwnScales({ ext: { scales: { fatigue: 9 } } }, {})).toEqual({
            ext: {},
        });
    });
});
