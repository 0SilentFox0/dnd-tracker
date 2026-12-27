import { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    applyMainActionUsed,
    assertCanAct,
    battleActionToEvent,
    type BattleMutationContext,
    BattleRuleError,
    canPay,
    lineText,
    logFields,
    type MutationResult,
    newBattleAction,
    replaceParticipant,
    replaceTerrain,
    requireActor,
} from '@/lib/utils/battle/kit';
import { rngOf } from '@/lib/utils/common/rng';
import { WFRP_ERRORS } from '@/systems/wfrp/rules/public';
import { isCanonDispel } from '@/systems/wfrpmagic/rules/dispel/dispel';
import { magicState } from '@/systems/wfrpmagic/rules/state';
import {
    sustainableZonesOf,
    wfrpSustainTest,
} from '@/systems/wfrpmagic/rules/sustain-zone';
import type { BattleMapConfig } from '@/types/battle/grid';

export const sustainZoneSchema = z
    .object({
        participantId: z.string().min(1),
        zoneId: z.string().min(1),
        roll: z.number().int().min(1).max(100).optional(),
        serverRoll: z.literal(true).optional(),
    })
    .strict();

type SustainZoneBody = z.infer<typeof sustainZoneSchema>;

export function sustainedMap(
    map: BattleMapConfig,
    zoneId: string,
    keep: boolean,
    round: number
): BattleMapConfig {
    const terrain = Object.fromEntries(
        Object.entries(map.terrain ?? {}).flatMap(([k, c]) => {
            if (c.zoneId !== zoneId) return [[k, c]];

            if (!keep) return [];

            return [
                [
                    k,
                    c.untilRound === undefined
                        ? c
                        : {
                              ...c,
                              untilRound: Math.max(c.untilRound, round + 1),
                          },
                ],
            ];
        })
    );

    const next = replaceTerrain(map, terrain);

    const zone = map.spellZones?.[zoneId];

    if (!keep || !zone || zone.untilRound === undefined || !next.spellZones)
        return next;

    return {
        ...next,
        spellZones: {
            ...next.spellZones,
            [zoneId]: {
                ...zone,
                untilRound: Math.max(zone.untilRound, round + 1),
            },
        },
    };
}

export function sustainZoneMutation(
    ctx: BattleMutationContext,
    body: SustainZoneBody
): MutationResult {
    if (!isCanonDispel(ctx.meta.rules))
        throw new BattleRuleError(
            'invalid_target',
            WFRP_ERRORS.MOMENTUM_UNSUPPORTED
        );

    const actor = requireActor(ctx, body.participantId, {
        missing: API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE,
        forbidden: API_ERRORS.FORBIDDEN,
        inactive: { code: 'action_rejected', message: API_ERRORS.ACTION_USED },
    });

    const id = actor.basicInfo.id;

    assertCanAct(ctx, id);

    if (magicState(actor).noMagicThisTurn)
        throw new BattleRuleError(
            'action_rejected',
            WFRP_ERRORS.WAR_WIZARD_NO_MAGIC
        );

    if (
        !canPay(
            actor,
            { kind: 'main', use: 'action:sustainZone' },
            ctx.meta.rules
        )
    )
        throw new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

    const map = ctx.meta.map;

    const zone = sustainableZonesOf(map, id).find(
        (z) => z.zoneId === body.zoneId
    );

    if (!map || !zone)
        throw new BattleRuleError(
            'invalid_target',
            WFRP_ERRORS.SUSTAIN_NO_ZONE
        );

    const round = ctx.scene.round;

    const test = wfrpSustainTest(actor, zone.spellName, {
        rules: ctx.meta.rules,
        rng: rngOf(ctx),
        presetRoll: body.serverRoll ? undefined : body.roll,
    });

    const updated = applyMainActionUsed(
        actor,
        ctx.meta.rules,
        'action:sustainZone'
    );

    const action = newBattleAction(
        actor,
        'ability',
        { battleId: ctx.scene.id, round, targets: [updated] },
        { actionDetails: {}, ...logFields(lineText([test.line], ' | ')) }
    );

    return {
        participants: replaceParticipant(ctx.participants, updated),
        pending: ctx.pending,
        events: [battleActionToEvent(action)],
        scene: { map: sustainedMap(map, body.zoneId, test.success, round) },
    };
}
