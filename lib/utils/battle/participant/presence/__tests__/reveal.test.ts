import { describe, expect, it } from 'vitest';

import { placeAtCells, revealReserve } from '../reveal';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import {
    drainedAtStart,
    withMagicLayer,
} from '@/lib/utils/battle/spell/pay/build';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const reserved = (id: string): BattleParticipant => {
    const p = placed(id);

    return { ...p, battleData: { ...p.battleData, reserved: true } };
};

const input = (over: Partial<Parameters<typeof revealReserve>[0]> = {}) => ({
    participants: [
        placed('hero', { side: ParticipantSide.ALLY }),
        placed('gob'),
    ],
    pending: [reserved('a'), reserved('b')],
    turnIndex: 0,
    round: 1,
    map: null,
    rules: DEFAULT_RULES,
    rng: () => 0.5,
    ...over,
});

const idsOf = (ps: BattleParticipant[]) => ps.map((p) => p.basicInfo.id);

describe('a revealed hero of a battle that starts with no mana', () => {
    const rules: Ruleset = {
        ...DEFAULT_RULES,
        magicLayers: {
            ...DEFAULT_RULES.magicLayers,
            payment: 'mana',
            recovery: {
                ...DEFAULT_RULES.magicLayers.recovery,
                start: 'empty',
            },
        },
    };

    const caster = (): BattleParticipant => {
        const p = reserved('a');

        return drainedAtStart(
            withMagicLayer(
                {
                    ...p,
                    basicInfo: {
                        ...p.basicInfo,
                        side: ParticipantSide.ALLY,
                    },
                    spellcasting: {
                        ...p.spellcasting,
                        spellSlots: { '1': { max: 4, current: 4 } },
                    },
                },
                { rules, stored: null }
            )
        );
    };

    const aura = makeParticipant({
        id: 'aura',
        abilities: [
            resolved({
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'modifyStat',
                        stat: 'spellSlots',
                        spellLevels: [1],
                        flat: 1,
                        target: 'allAllies',
                    },
                ],
            }),
        ],
    });

    const manaUsed = (hidden: BattleParticipant) => {
        const out = revealReserve(
            input({ participants: [aura], pending: [hidden], rules }),
            ['a'],
            { strict: true }
        );

        const p = out.participants.find((x) => x.basicInfo.id === 'a')!;

        return {
            max: p.battleData.pools?.[MANA_KEY]?.max,
            used: p.battleData.abilityUsage?.[MANA_KEY]?.battle,
        };
    };

    it('starts empty with the bonus of an aura', () => {
        expect(manaUsed(caster())).toEqual({ max: 10, used: 10 });
    });

    it('keeps what it has when it has spent since', () => {
        const hero = caster();

        const regained = {
            ...hero,
            battleData: {
                ...hero.battleData,
                abilityUsage: {
                    [MANA_KEY]: { battle: 3, round: 0, turn: 0 },
                },
            },
        };

        expect(manaUsed(regained)).toEqual({ max: 10, used: 3 });
    });
});

describe('revealReserve', () => {
    it('inserts revealed after the current one, clears reserved, rolls initiative', () => {
        const out = revealReserve(input(), ['a', 'b'], { strict: true });

        expect(idsOf(out.participants)).toEqual(['hero', 'a', 'b', 'gob']);
        expect(out.pending).toEqual([]);
        expect(out.revealed).toEqual(['a', 'b']);
        expect(out.missing).toEqual([]);
        expect(out.participants[1].battleData.reserved).toBeUndefined();
        expect(out.participants[1].battleData.revealPending).toBe(true);
        expect(typeof out.participants[1].abilities.initiative).toBe('number');
        expect(out.events.length).toBeGreaterThan(0);
    });

    it('skips over earlier revealPending entries', () => {
        const first = revealReserve(input(), ['a'], { strict: true });

        const second = revealReserve(
            input({
                participants: first.participants,
                pending: first.pending,
            }),
            ['b'],
            { strict: true }
        );

        expect(idsOf(second.participants)).toEqual(['hero', 'a', 'b', 'gob']);
    });

    it('strict: unknown id throws 404', () => {
        expect(() =>
            revealReserve(input(), ['x'], { strict: true })
        ).toThrow(expect.objectContaining({ status: 404 }));
    });

    it('non-strict: collects missing ids and reveals the rest', () => {
        const out = revealReserve(input(), ['x', 'a'], { strict: false });

        expect(out.missing).toEqual(['x']);
        expect(out.revealed).toEqual(['a']);
        expect(idsOf(out.participants)).toContain('a');
    });

    it('nothing revealed yields no events', () => {
        const out = revealReserve(input(), ['x'], { strict: false });

        expect(out.revealed).toEqual([]);
        expect(out.events).toEqual([]);
        expect(idsOf(out.participants)).toEqual(['hero', 'gob']);
    });
});

describe('placeAtCells', () => {
    const map = testMap(10);

    const posOf = (ps: BattleParticipant[], id: string) =>
        ps.find((p) => p.basicInfo.id === id)?.battleData.position;

    it('puts a creature on a free cell', () => {
        const out = placeAtCells(map, [placed('a')], ['a'], ['3:4']);

        expect(posOf(out, 'a')).toEqual({ x: 3, y: 4 });
    });

    it('moves to a neighbouring cell when the cell is taken', () => {
        const out = placeAtCells(
            map,
            [placed('a'), placed('b', { at: { x: 3, y: 4 } })],
            ['a'],
            ['3:4']
        );

        const pos = posOf(out, 'a');

        expect(pos).toBeDefined();
        expect(pos).not.toEqual({ x: 3, y: 4 });
        expect(Math.abs((pos?.x ?? 99) - 3)).toBeLessThanOrEqual(1);
        expect(Math.abs((pos?.y ?? 99) - 4)).toBeLessThanOrEqual(1);
    });

    it('spreads three creatures over one cell onto distinct cells', () => {
        const out = placeAtCells(
            map,
            [placed('a'), placed('b'), placed('c')],
            ['a', 'b', 'c'],
            ['5:5']
        );

        const keys = ['a', 'b', 'c'].map((id) => {
            const p = posOf(out, id);

            return `${p?.x}:${p?.y}`;
        });

        expect(new Set(keys).size).toBe(3);
    });
});

describe('revealReserve: an old second copy of a hero', () => {
    const copy = (id: string): BattleParticipant => {
        const p = reserved(id);

        return {
            ...p,
            basicInfo: {
                ...p.basicInfo,
                sourceId: 'ch1',
                sourceType: 'character',
            },
        };
    };

    const onField = () => {
        const p = copy('first');

        return { ...p, battleData: { ...p.battleData, reserved: undefined } };
    };

    it('is refused to the DM and left in the reserve by the plan', () => {
        const state = input({ participants: [onField()], pending: [copy('a')] });

        expect(() => revealReserve(state, ['a'], { strict: true })).toThrow(
            API_ERRORS.BATTLE_HERO_ALREADY_IN
        );

        const out = revealReserve(state, ['a'], { strict: false });

        expect(idsOf(out.participants)).toEqual(['first']);
        expect(out.missing).toEqual(['a']);
    });

    it('two reserved copies of one hero enter once', () => {
        const out = revealReserve(
            input({ pending: [copy('a'), copy('b')] }),
            ['a', 'b'],
            { strict: false }
        );

        expect(out.revealed).toEqual(['a']);
        expect(idsOf(out.pending)).toEqual(['b']);
    });
});
