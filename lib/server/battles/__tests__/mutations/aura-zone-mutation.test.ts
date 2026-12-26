import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { auraZoneMutation } from '@/lib/server/battles/mutations/aura-zone/aura-zone-mutation';
import {
    at,
    contextOf,
    far,
    MAP,
    near,
    type Over,
    UNLIT,
    VEIL,
    withEffect,
} from '@/lib/server/battles/mutations/spell/__tests__/fog-fixtures';
import { panicked } from '@/lib/test/courage';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { eventTextOf } from '@/lib/utils/battle/log/__tests__/event-text';
import { BattleAccessError } from '@/lib/utils/battle/store';
import { processStartOfRound } from '@/lib/utils/battle/turn/round/round-start';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const aura = resolved(
    {
        trigger: { event: 'passive' },
        effects: [
            {
                kind: 'modifyStat',
                stat: 'attackBonus',
                flat: 1,
                target: 'nearbyAllies',
            },
        ],
    },
    { id: 'unit-allies-aura-attackBonus' }
);

const owner = {
    ...hero,
    battleData: { ...hero.battleData, resolvedAbilities: [aura] },
};

const auraId = `${aura.key}:nearbyAllies`;

describe('aura-zone mutation', () => {
    it('накладає зону на обраних союзників і пише подію', () => {
        const out = auraZoneMutation(
            context({ participants: [owner, goblin] }),
            { participantId: 'hero', auraId, targetIds: ['hero'] }
        );

        expect(
            out.participants[0].battleData.activeEffects.map(
                (e) => e.zone?.ownerId
            )
        ).toEqual(['hero']);
        expect(eventTextOf(out.events[0])).toContain('у зоні');
    });

    it('ворог у зоні союзників — відмова; не свій хід — 403', () => {
        expect(() =>
            auraZoneMutation(context({ participants: [owner, goblin] }), {
                participantId: 'hero',
                auraId,
                targetIds: ['gob'],
            })
        ).toThrow(expect.objectContaining({ code: 'action_rejected' }));
        expect(() =>
            auraZoneMutation(
                context({
                    participants: [owner, goblin],
                    scene: { ...context().scene, turnIndex: 1 },
                }),
                { participantId: 'hero', auraId, targetIds: [] }
            )
        ).toThrow(BattleAccessError);
    });

    it('an enemy in the fog is refused like an unknown one, the DM may pick it', () => {
        const curse = resolved(
            {
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'modifyStat',
                        stat: 'attackBonus',
                        flat: -1,
                        target: 'nearbyEnemies',
                    },
                ],
            },
            { id: 'enemies-aura' }
        );

        const witch = at(
            {
                ...hero,
                battleData: { ...hero.battleData, resolvedAbilities: [curse] },
            },
            1
        );

        const pick = (id: string, over: Over = {}, there = far) =>
            auraZoneMutation(
                contextOf(DEFAULT_RULES, [witch, near, there], over),
                {
                    participantId: 'hero',
                    auraId: `${curse.key}:nearbyEnemies`,
                    targetIds: ['near', id],
                }
            );

        const refused = expect.objectContaining({
            code: 'action_rejected',
            message: API_ERRORS.BATTLE_TARGET_OUT_OF_SIDE,
        });

        expect(() => pick('ghost')).toThrow(refused);
        expect(() => pick('far')).toThrow(refused);

        for (const [, over] of UNLIT)
            expect(() => pick('far', over)).toThrow(refused);

        const [, open] = UNLIT[0];

        expect(() =>
            pick('far', { ...open, map: MAP }, withEffect(far, VEIL))
        ).not.toThrow();
        expect(() => pick('near')).not.toThrow();
        expect(() => pick('far', { isDM: true })).not.toThrow();
    });

    it('гравець обирає зону раз на раунд, ДМ може змінити', () => {
        const first = auraZoneMutation(
            context({ participants: [owner, goblin] }),
            { participantId: 'hero', auraId, targetIds: [] }
        );

        const again = context({ participants: first.participants });

        expect(() =>
            auraZoneMutation(again, {
                participantId: 'hero',
                auraId,
                targetIds: ['hero'],
            })
        ).toThrow(expect.objectContaining({ code: 'action_used' }));
        expect(() =>
            auraZoneMutation(
                { ...again, isDM: true },
                { participantId: 'hero', auraId, targetIds: ['hero'] }
            )
        ).not.toThrow();
    });

    it('у паніці зону не обрати', () => {
        const ctx = context({ participants: [panicked(owner), goblin] });

        expect(() =>
            auraZoneMutation(ctx, {
                participantId: 'hero',
                auraId,
                targetIds: [],
            })
        ).toThrow(expect.objectContaining({ code: 'action_used' }));
    });

    it('after the panic turn the DM may pick the zone again', () => {
        const later = context({
            participants: [panicked(owner), goblin],
            scene: { ...context().scene, turnIndex: 1 },
        });

        expect(() =>
            auraZoneMutation(
                { ...later, isDM: true },
                { participantId: 'hero', auraId, targetIds: [] }
            )
        ).not.toThrow();
    });

    it.each([['speed'], ['initiative'], ['attackBonus']] as const)(
        'without a map a chosen zone with only %s outlives the start of a round',
        (stat) => {
            const statAura = resolved(
                {
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'modifyStat',
                            stat,
                            flat: 2,
                            target: 'nearbyAllies',
                        },
                    ],
                },
                { id: `aura-${stat}` }
            );

            const chosen = auraZoneMutation(
                context({
                    participants: [
                        {
                            ...hero,
                            battleData: {
                                ...hero.battleData,
                                resolvedAbilities: [statAura],
                            },
                        },
                        goblin,
                    ],
                }),
                {
                    participantId: 'hero',
                    auraId: `${statAura.key}:nearbyAllies`,
                    targetIds: ['hero'],
                }
            ).participants;

            const timed = {
                ...chosen[0].battleData.activeEffects[0],
                id: 'timed',
                permanent: undefined,
                zone: undefined,
            };

            const [next] = processStartOfRound(
                [
                    {
                        ...chosen[0],
                        battleData: {
                            ...chosen[0].battleData,
                            activeEffects: [
                                ...chosen[0].battleData.activeEffects,
                                timed,
                            ],
                        },
                    },
                    chosen[1],
                ],
                2,
                [],
                () => 0.5,
                null,
                DEFAULT_RULES
            ).updatedInitiativeOrder;

            expect(next.battleData.activeEffects.map((e) => e.id)).toEqual([
                `zone:hero:${statAura.key}:nearbyAllies`,
                // the timed bonus of one round to speed or initiative still ends here
                ...(stat === 'attackBonus' ? ['timed'] : []),
            ]);
        }
    );
});
