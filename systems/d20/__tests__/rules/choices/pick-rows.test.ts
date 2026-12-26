import { describe, expect, it } from 'vitest';

import { alert, featsById, scores, spells } from './fixtures';

import {
    abilityRaise,
    featRows,
    pointSplits,
    skillRows,
    spellPool,
    togglePick,
    withoutLastPick,
} from '@/systems/d20/rules/choices/options/pick-rows';
import type { Choice } from '@/systems/d20/types/choices';

const choice = (extra: Partial<Choice>): Choice => ({
    id: 'c',
    label: 'C',
    level: 1,
    count: 1,
    kind: 'option',
    ...extra,
});

describe('togglePick', () => {
    it('adds, removes, and replaces the only pick', () => {
        expect(togglePick([], 'a', 2)).toEqual([{ id: 'a' }]);
        expect(togglePick([{ id: 'a' }], 'a', 2)).toEqual([]);
        expect(togglePick([{ id: 'a' }], 'b', 1)).toEqual([{ id: 'b' }]);
    });

    it('returns the same list when every pick is used', () => {
        const value = [{ id: 'a' }, { id: 'b' }];

        expect(togglePick(value, 'c', 2)).toBe(value);
    });
});

describe('abilityRaise', () => {
    const raise = choice({
        kind: 'abilityScore',
        points: 3,
        maxPerAbility: 2,
        max: 20,
        abilities: ['dexterity', 'constitution', 'intelligence'],
    });

    const row = (ability: string, value: { id: string }[], at = scores) =>
        abilityRaise(raise, value, { scores: at }).rows.find(
            (r) => r.ability === ability
        );

    it('counts the points left and the new value', () => {
        const value = [{ id: 'dexterity' }, { id: 'dexterity' }];

        expect(abilityRaise(raise, value, { scores }).left).toBe(1);
        expect(row('dexterity', value)).toMatchObject({
            added: 2,
            before: scores.dexterity,
            after: scores.dexterity + 2,
            canAdd: false,
        });
        expect(row('intelligence', value)).toMatchObject({ canAdd: true });
    });

    it('stops at the cap and when no point is left', () => {
        expect(row('dexterity', [], { ...scores, dexterity: 20 })).toMatchObject(
            { atMax: true, canAdd: false }
        );
        expect(
            abilityRaise(
                raise,
                [
                    { id: 'dexterity' },
                    { id: 'constitution' },
                    { id: 'constitution' },
                ],
                { scores }
            ).rows.some((r) => r.canAdd)
        ).toBe(false);
    });

    it('starts from the value other choices already raised', () => {
        const { rows } = abilityRaise(raise, [{ id: 'dexterity' }], {
            scores,
            scoreAfter: { ...scores, dexterity: scores.dexterity + 3 },
        });

        expect(rows[0]).toMatchObject({
            before: scores.dexterity + 2,
            after: scores.dexterity + 3,
        });
    });

    it('takes back one point at a time', () => {
        expect(
            withoutLastPick([{ id: 'a' }, { id: 'b' }, { id: 'a' }], 'a')
        ).toEqual([{ id: 'a' }, { id: 'b' }]);
    });
});

describe('pointSplits', () => {
    it.each([
        [3, 2, 3, [[2, 1], [1, 1, 1]]],
        [2, 20, 6, [[2], [1, 1]]],
        [1, 20, 2, [[1]]],
        [3, 2, 2, [[2, 1]]],
        [3, 1, 2, []],
    ])('%i points, %i each, %i abilities', (points, most, abilities, splits) => {
        expect(pointSplits(points, { most, abilities })).toEqual(splits);
    });
});

describe('skillRows', () => {
    const skills: Choice['skills'] = ['stealth', 'perception'];

    const proficient = new Set(['stealth'] as const);

    const pick = choice({ kind: 'skill', skills });

    it('marks a skill another source gives, but not the pick itself', () => {
        expect(skillRows(pick, [], { proficient })).toEqual([
            { skill: 'stealth', available: true, owned: true },
            { skill: 'perception', available: true, owned: false },
        ]);

        const owned = (sources: number) =>
            skillRows(pick, [{ id: 'stealth' }], {
                proficient,
                skillCounts: new Map([['stealth', sources]]),
            })[0].owned;

        expect(owned(1)).toBe(false);
        expect(owned(2)).toBe(true);
    });

    it('offers expertise only in known skills', () => {
        expect(
            skillRows(choice({ kind: 'expertise', skills }), [], {
                proficient,
            }).map((r) => r.available)
        ).toEqual([true, false]);
    });
});

describe('spellPool', () => {
    const pool = (maxLevel: number | 'slots', maxSlotLevel = 0) =>
        spellPool(
            choice({
                kind: 'spell',
                spells: { lists: ['Wizard'], minLevel: 0, maxLevel },
            }),
            { spells, maxSlotLevel }
        );

    it('keeps the list and the levels of the choice', () => {
        expect(pool(0)).toMatchObject({ levels: [0] });
        expect(pool(0)?.spells.map((s) => s.id)).toEqual(['sp-firebolt']);
        expect(pool('slots', 1)?.levels).toEqual([0, 1]);
        expect(pool('slots', 1)?.spells.map((s) => s.id)).toEqual([
            'sp-firebolt',
            'sp-missile',
        ]);
    });
});

describe('featRows', () => {
    it('does not offer a feat another choice took', () => {
        const [row] = featRows(
            choice({ kind: 'feat', featTypes: [alert.type] }),
            [],
            {
                feats: [alert],
                totalLevel: 1,
                scores,
                featCounts: new Map([[alert.id, 1]]),
            }
        );

        expect(row).toMatchObject({ taken: true, available: false });
        expect(featsById[alert.id]).toBe(row.feat);
    });
});
