import { describe, expect, it } from 'vitest';

import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyGrantAbilities } from '@/lib/utils/battle/spell/cast/grants/ability';
import { applyCastExtension } from '@/lib/utils/battle/spell/cast/steps/extension';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import type { BattleParticipant } from '@/types/battle';

const wfrpCaster = (id: string): BattleParticipant => {
    const p = makeParticipant({ id });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            system: slotOf({
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, wp: 42 },
            }),
        },
    };
};

const spell = resolved(
    { id: 'sp', name: 'Spell', trigger: { event: 'spellCast' }, effects: [] } as never,
    { type: 'effect', id: 'sp1', name: 'Spell' }
);

const granted = resolved({
    trigger: { event: 'passive' },
    effects: [{ kind: 'note', text: 'x' }],
});

const cast = (formula: string, rng = seq(0), targets = ['h']) => {
    const flow = {
        ps: [
            wfrpCaster('c'),
            ...targets.map((id) => makeParticipant({ id })),
        ],
        messages: [],
        summons: [],
        ctx: { round: 1, rng, rules: DEFAULT_RULES },
    };

    applyGrantAbilities({
        flow,
        effects: [
            {
                kind: 'grantAbility',
                ability: granted,
                target: 'targets',
                duration: { rounds: { formula } },
            },
        ] as unknown as SpellEffect[],
        casterId: 'c',
        castId: 'cast',
        targetIds: targets,
        ability: spell,
        saveDc: 14,
        round: 1,
    });

    return flow.ps;
};

const durations = (ps: BattleParticipant[], ids: string[]) =>
    ids.map(
        (id) =>
            ps.find((p) => p.basicInfo.id === id)?.battleData.activeEffects[0]
                .duration
    );

describe('formula duration on cast', () => {
    it('resolves the formula against the caster', () => {
        expect(durations(cast('wpb'), ['h'])).toEqual([4]);
    });

    it('gives every target of one cast the same duration', () => {
        const ps = cast('1d4', seq(0.99), ['a', 'b']);

        expect(durations(ps, ['a', 'b'])).toEqual([4, 4]);
    });

    it('multiplies a formula duration on extension', () => {
        const caster = wfrpCaster('c');

        const chosen = {
            definition: {
                targeting: { kind: 'self' },
                effects: [
                    {
                        kind: 'grantAbility',
                        duration: { rounds: { formula: 'wpb' } },
                    },
                ],
            },
        } as never;

        const out = applyCastExtension(
            chosen,
            [],
            undefined,
            { durationMul: 2 },
            { caster, participants: [caster], rules: DEFAULT_RULES }
        );

        const effects = (
            out.spell as unknown as {
                definition: { effects: { duration: { rounds: number } }[] };
            }
        ).definition.effects;

        expect(effects[0].duration.rounds).toBe(8);
    });
});

describe('applyCastExtension flat additions', () => {
    const caster = wfrpCaster('c');

    const run = (
        targeting: object,
        actual: object,
        declared?: object,
        rounds = 6
    ) =>
        applyCastExtension(
            {
                definition: {
                    targeting,
                    effects: [{ kind: 'grantAbility', duration: { rounds } }],
                },
            } as never,
            [],
            declared as never,
            actual as never,
            { caster, participants: [caster], rules: DEFAULT_RULES }
        );

    const roundsOf = (out: ReturnType<typeof run>) =>
        (
            out.spell as unknown as {
                definition: { effects: { duration: { rounds: number } }[] };
            }
        ).definition.effects[0].duration.rounds;

    it('durationAddRounds adds after the multiplier', () => {
        expect(roundsOf(run({ kind: 'self' }, { durationAddRounds: 6 }))).toBe(12);
        expect(
            roundsOf(run({ kind: 'self' }, { durationMul: 2, durationAddRounds: 6 }))
        ).toBe(18);
    });

    it('durationAddRounds is clamped to the duration cap', () => {
        expect(
            roundsOf(run({ kind: 'self' }, { durationAddRounds: 99999 }, undefined, 6))
        ).toBeLessThan(99999);
    });
});

describe('applyCastExtension reach', () => {
    const at = (id: string, x: number): BattleParticipant => {
        const p = makeParticipant({ id });

        return { ...p, battleData: { ...p.battleData, position: { x, y: 0 } } };
    };

    it('drops targets beyond the range the roll paid for', () => {
        const caster = at('c', 0);

        const near = at('near', 1);

        const far = at('far', 3);

        const out = applyCastExtension(
            { name: 'B', definition: { targeting: { kind: 'ally', range: 5 }, effects: [] } } as never,
            ['near', 'far'],
            { rangeAddFt: 36 },
            { rangeAddFt: 5 },
            { caster, participants: [caster, near, far], rules: DEFAULT_RULES, map: { cols: 10, rows: 10, background: null, opacity: 0.3 } }
        );

        expect(out.targetIds).toEqual(['near']);
        expect(out.dropped).toBe(true);
    });
});
