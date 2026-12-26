import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { magicState, withMagicState } from '@/systems/wfrpmagic/rules/state';
import {
    dispelMutation,
    dispelSchema,
} from '@/systems/wfrpmagic/server/dispel-mutation';
import { malignantMutation } from '@/systems/wfrpmagic/server/malignant-mutation';
import type { BattleParticipant } from '@/types/battle';

const rulesOf = (preset: 'canon5e' | 'legacy') =>
    RulesetSchema.parse({ ...WFRP_RULES, edition: { preset } });

const chars = slotOf({
    ...DEFAULT_CHARACTERISTICS,
    base: { ...DEFAULT_CHARACTERISTICS.base, int: 60, wp: 40 },
    skillAdvances: { 'language:magick': 10 },
});

const hero = (): BattleParticipant => {
    const base = participant('hero', { controlledBy: 'user-1' });

    return { ...base, abilities: { ...base.abilities, system: chars } };
};

const foe = (): BattleParticipant =>
    withMagicState(
        participant('foe', {
            side: ParticipantSide.ENEMY,
            controlledBy: 'dm',
        }),
        { lastCast: { spell: 'Bolt', sl: 1 } }
    );

const ctxOf = (
    participants: BattleParticipant[],
    preset: 'canon5e' | 'legacy' = 'canon5e'
) => {
    const c = context({ participants, rng: () => 0.5 });

    return { ...c, meta: { ...c.meta, rules: rulesOf(preset) } };
};

const holder = (): BattleParticipant =>
    withMagicState(foe(), {
        held: [{ castId: 'c1', spellName: 'Shell', cn: 20 }],
    });

const body = {
    participantId: 'hero',
    targetId: 'foe',
    mode: 'persistent',
} as const;

const find = (out: { participants: BattleParticipant[] }, id: string) =>
    out.participants.find((p) => p.basicInfo.id === id)!;

describe('Dispel action', () => {
    it('reactive mode is gone: a reactive Dispel is an offer in the cast window', () => {
        expect(
            dispelSchema.safeParse({ ...body, mode: 'reactive' }).success
        ).toBe(false);
    });

    it('a persistent attempt needs a held spell with a CN', () => {
        expect(() =>
            dispelMutation(ctxOf([hero(), foe()]), { ...body, roll: 10 })
        ).toThrow('wfrpErrors.dispelNoTarget');
    });

    it('an untrained fighter cannot attempt it (Language (Magick) is Advanced)', () => {
        const base = participant('hero', { controlledBy: 'user-1' });

        expect(() =>
            dispelMutation(ctxOf([base, holder()]), { ...body, roll: 10 })
        ).toThrow('wfrpErrors.talentActionSkillMissing');
    });

    it('counts the `dispel` cast modifiers like a reactive dispel', () => {
        const progressOf = (p: BattleParticipant) =>
            magicState(
                find(
                    dispelMutation(ctxOf([p, holder()]), { ...body, roll: 10 }),
                    'hero'
                )
            ).dispelProgress?.progress ?? 0;

        const warded = hero();

        expect(
            progressOf({
                ...warded,
                battleData: {
                    ...warded.battleData,
                    resolvedAbilities: [
                        trait([
                            {
                                kind: 'wfrpCastMod',
                                direction: 'dispel',
                                sl: 2,
                            },
                        ]),
                    ],
                },
            })
        ).toBe(progressOf(hero()) + 2);
    });

    it('is unavailable outside canon5e', () => {
        expect(() =>
            dispelMutation(ctxOf([hero(), foe()], 'legacy'), {
                ...body,
                roll: 10,
            })
        ).toThrow();
    });
});

describe('Malignant Influence toggle', () => {
    it('sets and clears the flag', () => {
        const on = malignantMutation(ctxOf([hero()]), {
            participantId: 'hero',
            on: true,
        });

        expect(magicState(find(on, 'hero')).malignant).toBe(true);

        const off = malignantMutation(ctxOf(on.participants), {
            participantId: 'hero',
            on: false,
        });

        expect(magicState(find(off, 'hero')).malignant).toBeUndefined();
    });
});
