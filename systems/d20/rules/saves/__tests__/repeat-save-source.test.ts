import { describe, expect, it } from 'vitest';

import { rollEffectEnds } from '../save-ends';

import {
    makeEffect,
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const FAIL_THEN_PASS = () => seq(0.05, 0.95);

const guarded = (
    flag: Record<string, unknown>,
    saveEnds: Partial<NonNullable<ActiveEffect['saveEnds']>>
): BattleParticipant[] => {
    const bearer = makeParticipant({
        id: 'bearer',
        abilities: [
            resolved({
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'flag',
                        flag: 'saveAdvantage',
                        abilities: 'all',
                        ...flag,
                    },
                ],
            } as never),
        ],
    });

    const fey = makeParticipant({ id: 'src' });

    return [
        {
            ...bearer,
            battleData: {
                ...bearer.battleData,
                activeEffects: [
                    makeEffect('held', {
                        type: 'condition',
                        saveEnds: { ability: 'wisdom', dc: 12, ...saveEnds },
                        source: { participantId: 'src', name: 'src' },
                    }),
                ],
            },
        },
        { ...fey, abilities: { ...fey.abilities, creatureType: 'fey' } },
    ];
};

const repeat = (ps: BattleParticipant[]) =>
    rollEffectEnds(ps[0], 'held', ps, DEFAULT_RULES, FAIL_THEN_PASS(), 2)
        .success;

describe('a repeated save knows what it is against', () => {
    it('keeps the advantage against spells', () => {
        expect(repeat(guarded({ vsSpells: true }, { vsSpell: true }))).toBe(
            true
        );
    });

    it('gives none against what was not a spell, nor to an old effect', () => {
        expect(repeat(guarded({ vsSpells: true }, {}))).toBe(false);
    });

    it('keeps the advantage against the creature type of the source', () => {
        expect(repeat(guarded({ vsCreatureTypes: ['fey'] }, {}))).toBe(true);
    });

    it('is told by a spell condition that it came from a spell', () => {
        const caster = makeParticipant({ id: 'caster' });

        const target = makeParticipant({ id: 'target' });

        const ability = {
            ...resolved({
                trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
                effects: [],
            } as never),
            key: 'spell:hold',
        };

        const out = applyEffect({
            participants: [caster, target],
            ability,
            effectIndex: 0,
            ownerId: 'caster',
            effect: {
                kind: 'applyCondition',
                condition: 'paralyzed',
                duration: { rounds: 3 },
                saveEnds: { ability: 'wisdom' },
            } as never,
            targetIds: ['target'],
            event: {
                type: 'spellCast',
                phase: 'after',
                actorId: 'caster',
                targetIds: ['target'],
            },
            ctx: { round: 1, rng: () => 0.5, rules: DEFAULT_RULES },
        });

        expect(
            out.participants[1].battleData.activeEffects[0].saveEnds
        ).toMatchObject({ vsSpell: true });
    });
});
