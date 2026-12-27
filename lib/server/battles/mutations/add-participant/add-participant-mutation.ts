import { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { UNIT_QUANTITY } from '@/lib/constants/battle/units';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { mapCellSchema } from '@/lib/schemas/battle/battles';
import {
    type CharacterRow,
    defaultSourceLoaders,
    type SourceLoaders,
} from '@/lib/server/battles/mutations/source-loaders';
import { buildCampaignContextForStart } from '@/lib/server/battles/mutations/start/start-build-context';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { canStand } from '@/lib/utils/battle/grid/occupancy';
import { modeEnter, modePlaceOne } from '@/lib/utils/battle/modes/server';
import { heroIdsIn } from '@/lib/utils/battle/participant/presence/heroes-in-battle';
import {
    reserveOf,
    toReserve,
} from '@/lib/utils/battle/participant/presence/reserve';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { drainedAtStart } from '@/lib/utils/battle/spell/pay/build';
import {
    BattleAccessError,
    BattleRuleError,
    dmEvent,
} from '@/lib/utils/battle/store';
import {
    calculateInitiative,
    compareInitiative,
    initiativeSlot,
} from '@/lib/utils/battle/turn/initiative/initiative';
import { runJoinTests } from '@/lib/utils/battle/turn/round/join-triggers';
import type { CampaignSpellContext } from '@/lib/utils/battle/types/participant';
import { rngOf } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

export const addParticipantSchema = z.object({
    sourceId: z.string(),
    type: z.enum([ParticipantSourceType.CHARACTER, ParticipantSourceType.UNIT]),
    side: z.enum([ParticipantSide.ALLY, ParticipantSide.ENEMY]),
    quantity: z
        .number()
        .int()
        .min(UNIT_QUANTITY.min)
        .max(UNIT_QUANTITY.max)
        .optional()
        .default(1),
    reserved: z.boolean().optional(),
    position: mapCellSchema.optional(),
});

export type AddParticipantBody = z.infer<typeof addParticipantSchema>;

export interface AddParticipantDeps extends SourceLoaders {
    buildContext(
        campaignId: string,
        character: CharacterRow
    ): Promise<CampaignSpellContext | undefined>;
}

const defaultDeps: AddParticipantDeps = {
    ...defaultSourceLoaders,
    buildContext: async (campaignId, character) =>
        (await buildCampaignContextForStart(campaignId, [character], []))
            .campaignContext,
};

/** A unit added mid-battle copies the multipliers of a same-source enemy on the field or in the reserve; none there means ×1. */
function matchScaling(
    fresh: BattleParticipant,
    twin: BattleParticipant
): BattleParticipant {
    const { hpMultiplier, damageMultiplier } = twin.battleData;

    if (hpMultiplier === undefined && damageMultiplier === undefined)
        return fresh;

    const maxHp = Math.max(
        1,
        Math.round(fresh.combatStats.maxHp * (hpMultiplier ?? 1))
    );

    return {
        ...fresh,
        combatStats: { ...fresh.combatStats, maxHp, currentHp: maxHp },
        battleData: { ...fresh.battleData, hpMultiplier, damageMultiplier },
    };
}

function placeFirst(
    ctx: BattleMutationContext,
    first: BattleParticipant,
    to: GridPoint
): BattleParticipant {
    const map = ctx.meta.map;

    if (!map)
        throw new BattleRuleError('action_rejected', API_ERRORS.BATTLE_NO_MAP);

    const own = modePlaceOne(map, {
        participants: ctx.participants,
        mover: first,
        to,
    });

    if (own) return own;

    if (!canStand(map, ctx.participants, first, to))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_CELL_BLOCKED
        );

    return { ...first, battleData: { ...first.battleData, position: to } };
}

function enterMap(
    ctx: BattleMutationContext,
    added: BattleParticipant[],
    position: GridPoint | undefined
): BattleParticipant[] {
    return added.map((p, i) => {
        const asleep = modeEnter(ctx.meta.map, p);

        return i === 0 && position ? placeFirst(ctx, asleep, position) : asleep;
    });
}

function assertHeroAbsent(ctx: BattleMutationContext, sourceId: string) {
    const refusal = heroIdsIn(ctx.participants).has(sourceId)
        ? API_ERRORS.BATTLE_HERO_ALREADY_IN
        : heroIdsIn(reserveOf(ctx.pending)).has(sourceId)
          ? API_ERRORS.BATTLE_HERO_IN_RESERVE
          : null;

    if (refusal) throw new BattleRuleError('action_rejected', refusal);
}

async function buildAdded(
    deps: AddParticipantDeps,
    ctx: BattleMutationContext,
    data: AddParticipantBody
): Promise<BattleParticipant[]> {
    const side = data.side;

    const battleId = ctx.scene.id;

    const added: BattleParticipant[] = [];

    if (data.type === ParticipantSourceType.CHARACTER) {
        assertHeroAbsent(ctx, data.sourceId);

        const character = await deps.loadCharacter(data.sourceId);

        if (!character || character.campaignId !== ctx.scene.campaignId) {
            throw new BattleAccessError(404, API_ERRORS.CHARACTER_NOT_FOUND);
        }

        const campaignContext = await deps.buildContext(
            ctx.scene.campaignId,
            character
        );

        added.push(
            await deps.fromCharacter(
                character,
                battleId,
                side,
                undefined,
                campaignContext,
                { rules: ctx.meta.rules }
            )
        );
    } else {
        const unit = await deps.loadUnit(data.sourceId, ctx.scene.campaignId);

        if (!unit || unit.campaignId !== ctx.scene.campaignId) {
            throw new BattleAccessError(404, API_ERRORS.BATTLE_UNIT_NOT_FOUND);
        }

        const twin =
            side === ParticipantSide.ENEMY
                ? [...ctx.participants, ...reserveOf(ctx.pending)].find(
                      (p) =>
                          p.basicInfo.sourceId === unit.id &&
                          p.basicInfo.side === ParticipantSide.ENEMY
                  )
                : undefined;

        const racesById = {
            [unit.raceId ?? '']: await deps.loadRace(
                unit.raceId,
                ctx.scene.campaignId
            ),
        };

        for (let i = 0; i < (data.quantity ?? 1); i++) {
            const fresh = await deps.fromUnit(
                unit,
                battleId,
                side,
                i + 1,
                racesById,
                ctx.meta.rules
            );

            added.push(twin ? matchScaling(fresh, twin) : fresh);
        }
    }

    return added;
}

function insertNewcomers(
    ctx: BattleMutationContext,
    baked: BattleParticipant[]
) {
    let order = baked.slice(0, ctx.participants.length);

    let turnIndex = ctx.scene.turnIndex;

    for (const newcomer of baked.slice(ctx.participants.length)) {
        const initiative = calculateInitiative(newcomer, [...order, newcomer], {
            rules: ctx.meta.rules,
        });

        const p = {
            ...newcomer,
            abilities: { ...newcomer.abilities, initiative },
        };

        const current = order[turnIndex];

        let at: number;

        if (current && compareInitiative(p, current, ctx.meta.rules) < 0) {
            // this round slot has passed: the current stays current, the newcomer acts from the next round
            at = initiativeSlot(order, p, ctx.meta.rules);
            turnIndex++;
        } else {
            // order after reveals is not monotonic: search only among those still to act (after the just-entered)
            let afterRun = turnIndex + 1;

            while (order[afterRun]?.battleData.revealPending) afterRun++;

            at = initiativeSlot(order, p, ctx.meta.rules, afterRun);
        }

        order = [...order.slice(0, at), p, ...order.slice(at)];
    }

    return { order, turnIndex };
}

export function createAddParticipantMutation(
    deps: AddParticipantDeps = defaultDeps
) {
    return async (
        ctx: BattleMutationContext,
        data: AddParticipantBody
    ): Promise<MutationResult> => {
        const added = await buildAdded(deps, ctx, data);

        if (data.reserved) {
            return {
                participants: ctx.participants,
                pending: [
                    ...ctx.pending,
                    ...added.map(drainedAtStart).map(toReserve),
                ],
                events: [],
            };
        }

        const addedIds = new Set(added.map((p) => p.basicInfo.id));

        const baked = applyBakedAuras(
            [...ctx.participants, ...enterMap(ctx, added, data.position)],
            addedIds
        ).map((p) => (addedIds.has(p.basicInfo.id) ? drainedAtStart(p) : p));

        const { order, turnIndex } = insertNewcomers(ctx, baked);

        const { participants, joinTests } = runJoinTests(
            order,
            {
                round: ctx.scene.round,
                rng: rngOf(ctx),
                rules: ctx.meta.rules,
                map: ctx.meta.map,
            },
            [...addedIds]
        );

        return {
            participants,
            pending: ctx.pending,
            ...(turnIndex !== ctx.scene.turnIndex && { scene: { turnIndex } }),
            events: [
                dmEvent(
                    ctx.scene.round,
                    textRef('battleLog.dm.added', {
                        names: added.map((p) => p.basicInfo.name).join(', '),
                    }),
                    added.map((p) => ({
                        participantId: p.basicInfo.id,
                        participantName: p.basicInfo.name,
                    }))
                ),
                ...(joinTests.lines.length > 0
                    ? [
                          dmEvent(
                              ctx.scene.round,
                              joinTests.lines,
                              joinTests.targets
                          ),
                      ]
                    : []),
            ],
        };
    };
}
