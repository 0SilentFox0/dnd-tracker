import { describe, expect, it } from 'vitest';

import { applyCastExtension } from '../extension';
import { applyGrantAbilities } from '../grant-ability';

import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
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
