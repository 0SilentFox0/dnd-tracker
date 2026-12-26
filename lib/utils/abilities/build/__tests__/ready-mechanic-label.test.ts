import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';

describe('an unnamed ready mechanic in the log', () => {
    it('is named by its label, never by its id', () => {
        const ready = READY_MECHANICS.counterBlow.build(DEFAULT_RULES);

        const [ability] = mechanicAbilities(
            {
                customMechanics: {
                    list: [
                        {
                            ...ready,
                            ability: {
                                ...ready.ability,
                                trigger: { event: 'turnStart' },
                                limits: { chance: 1 },
                                effects: [
                                    { kind: 'text', text: 'x' } as never,
                                ],
                            },
                        },
                    ],
                },
            },
            'units'
        );

        const hero = makeParticipant({
            id: 'd',
            side: ParticipantSide.ENEMY,
            abilities: [ability],
        });

        const { messages } = runAbilities(
            [hero],
            { type: 'turnStart', actorId: 'd' },
            { round: 1, rules: DEFAULT_RULES, rng: seq(0.9) }
        );

        expect(messages).toContainEqual({
            message: 'abilityText.log.chanceMissed',
            params: { ability: ability.label, chance: 1 },
        });
    });
});
