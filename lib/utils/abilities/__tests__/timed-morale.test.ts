import { describe, expect, it } from 'vitest';

import { withCourage, withCourageScale } from '@/lib/test/courage';
import { makeParticipant as bareParticipant, resolved, seq } from './fixtures';

import { textOf } from '@/lib/i18n/test/text';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent } from '@/types/abilities';

const makeParticipant = (opts: Parameters<typeof bareParticipant>[0]) =>
    withCourage(bareParticipant(opts), 0);

const bonusAction = (key: string) =>
    ({
        type: 'bonusAction',
        actorId: 'a',
        abilityKey: key,
        targetIds: ['t'],
    }) as AbilityEvent;

const timedMorale = (flat: number) =>
    resolved({
        trigger: { event: 'bonusAction' },
        effects: [
            {
                kind: 'modifyStat',
                stat: 'scale',
                scale: 'courage',
                flat,
                duration: { rounds: 2 },
                target: 'eventTarget',
            },
        ],
    });

describe('timed morale', () => {
    it('needs a duration in a bonus action', () => {
        const base = {
            id: 'a',
            name: 'Клич',
            trigger: { event: 'bonusAction' },
        };

        const bad = AbilitySchema.safeParse({
            ...base,
            effects: [
                {
                    kind: 'modifyStat',
                    stat: 'scale',
                    scale: 'courage',
                    flat: 1,
                },
            ],
        });

        expect(bad.success).toBe(false);
        expect(JSON.stringify(bad.error?.issues)).toContain(
            'abilities.validation.scaleNeedsDuration'
        );
    });

    it('negative timed morale respects fear immunity', () => {
        const ability = timedMorale(-1);

        const immune = resolved(
            {
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'flag',
                        flag: 'conditionImmunity',
                        conditions: ['fear'],
                    },
                ],
            },
            { id: 'i' }
        );

        const run = (target: ReturnType<typeof makeParticipant>) =>
            runAbilities(
                [makeParticipant({ id: 'a', abilities: [ability] }), target],
                bonusAction(ability.key),
                {
                    rules: withCourageScale(DEFAULT_RULES),
                    round: 1,
                    rng: seq(0),
                }
            );

        const hit = run(makeParticipant({ id: 't' }));

        expect(hit.participants[1].battleData.activeEffects).toHaveLength(1);

        const blocked = run(makeParticipant({ id: 't', abilities: [immune] }));

        expect(blocked.participants[1].battleData.activeEffects).toHaveLength(
            0
        );
        expect(blocked.messages.map((m) => textOf(m)).join()).toContain(
            'імунітет'
        );
    });
});
