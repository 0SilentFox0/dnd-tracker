import { describe, expect, it } from 'vitest';

import {
    allocatePicks,
    pickViolation,
    type SpellPick,
    spellPicksOf,
} from '@/systems/wfrpmagic/rules/spell-picks';

import { featEffectIssue } from '@/scripts/templates/systems/wfrp/feat-effects';

const feat = (effect: Record<string, unknown>) => ({
    abilities: [
        { id: 'a1', trigger: { event: 'passive' }, effects: [effect] },
    ],
});

const feats = new Map([
    [
        'minor-gift',
        feat({
            kind: 'wfrpSpellPick',
            spellLists: ['Cantrips'],
            count: 3,
            xp: 'petty',
        }),
    ],
    [
        'wild-spark',
        feat({
            kind: 'wfrpSpellPick',
            spellLists: ['School of Embers', 'Thornwitchery'],
            count: 1,
        }),
    ],
    ['plain', { abilities: [] }],
]);

const LISTS: Record<string, string[]> = {
    c1: ['Cantrips'],
    c2: ['Cantrips'],
    c3: ['Cantrips'],
    c4: ['Cantrips'],
    e1: ['School of Embers'],
    e2: ['School of Embers'],
    x: ['Common Arcana'],
};

const listsOf = (id: string) => LISTS[id] ?? [];

describe('spellPicksOf', () => {
    it('reads the picks of the bought talents only', () => {
        expect(spellPicksOf({ 'minor-gift': 1, plain: 1 }, feats)).toEqual([
            {
                source: 'minor-gift',
                lists: ['Cantrips'],
                count: 3,
                xp: 'petty',
            },
        ]);
        expect(spellPicksOf({ 'minor-gift': 0 }, feats)).toEqual([]);
        expect(spellPicksOf({ missing: 1 }, feats)).toEqual([]);
    });
});

describe('allocatePicks', () => {
    const picks = spellPicksOf({ 'minor-gift': 1, 'wild-spark': 1 }, feats);

    it('fills each pick up to its count and leaves the rest outside', () => {
        const { chosen, outside } = allocatePicks(
            ['c1', 'c2', 'c3', 'c4', 'e1', 'e2', 'x'],
            picks,
            listsOf
        );

        expect(chosen).toEqual([['c1', 'c2', 'c3'], ['e1']]);
        expect(outside).toEqual(['c4', 'e2', 'x']);
    });

    it('skips spells bought with XP', () => {
        const { chosen, outside } = allocatePicks(
            ['c1', 'c2', 'c3', 'c4'],
            picks,
            listsOf,
            new Set(['c4'])
        );

        expect(chosen[0]).toEqual(['c1', 'c2', 'c3']);
        expect(outside).toEqual([]);
    });
});

describe('pickViolation (player knownSpells write)', () => {
    const picks: SpellPick[] = spellPicksOf({ 'minor-gift': 1 }, feats);

    const check = (current: string[], next: string[]) =>
        pickViolation({ picks, current, next, listsOf });

    it('allows a petty inside the pool and the limit', () => {
        expect(check([], ['c1'])).toBe(false);
        expect(check(['c1', 'c2'], ['c1', 'c2', 'c3'])).toBe(false);
    });

    it('refuses the 4th petty and a spell outside the pool', () => {
        expect(check(['c1', 'c2', 'c3'], ['c1', 'c2', 'c3', 'c4'])).toBe(true);
        expect(check(['c1'], ['c1', 'x'])).toBe(true);
    });

    it('keeps old manual spells as outside the pool without blocking removals', () => {
        expect(check(['x', 'e1'], ['x'])).toBe(false);
        expect(check(['x'], ['x', 'c1'])).toBe(false);
    });

    it('refuses everything for a hero without picks', () => {
        expect(
            pickViolation({ picks: [], current: [], next: ['c1'], listsOf })
        ).toBe(true);
    });
});

describe('wfrpSpellPick validator row', () => {
    it('accepts a valid effect and rejects a bad xp scale', () => {
        const ok = {
            kind: 'wfrpSpellPick',
            spellLists: ['Cantrips'],
            count: 3,
            xp: 'petty',
        };

        expect(featEffectIssue(ok)).toBeNull();
        expect(featEffectIssue({ ...ok, xp: 'dark' })).toContain(
            'wfrpSpellPick'
        );
        expect(featEffectIssue({ ...ok, count: 0 })).toContain('count');
    });
});
