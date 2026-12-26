import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { resolveDowned } from '@/lib/utils/abilities/engine/core/run-abilities';
import {
    emitAndSettle,
    movedEvent,
} from '@/lib/utils/battle/common/emit-events';
import { cellKey, hazardHit, hazardLabel } from '@/lib/utils/battle/grid';
import { lineText, logFields } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { sceneStatePatch } from '@/lib/utils/battle/scene-state';
import { hasAnchors } from '@/lib/utils/battle/spell/anchored-zone';
import { zoneMove } from '@/lib/utils/battle/spell/zone-triggers';
import { type NewBattleEvent, systemEvent } from '@/lib/utils/battle/store';
import { rngOf } from '@/lib/utils/common/rng';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint, TerrainCell } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

interface MoveOutcome {
    participants: BattleParticipant[];
    moved: BattleParticipant;
    hazard: TerrainCell | null;
    messages: LogLine[];
    events: NewBattleEvent[];
    sceneState?: SystemSlot;
    /** Path walked freely from `from`; only then do spell zones trigger. */
    trail?: { from: GridPoint | undefined; path: GridPoint[] };
    /** Position before the move; a changed position fires `moved` */
    from: GridPoint | undefined;
}

export function finishMove(
    ctx: BattleMutationContext,
    {
        participants,
        moved,
        hazard,
        messages,
        events: attackEvents,
        sceneState,
        trail,
        from,
    }: MoveOutcome
): MutationResult {
    const patch = sceneStatePatch(ctx.scene.sceneState, sceneState);

    const scene = Object.keys(patch).length > 0 ? { scene: patch } : {};

    const events = [
        ...(messages.length
            ? [systemEvent(ctx.scene.round, lineText(messages, '; '))]
            : []),
        ...attackEvents,
    ];

    const hit =
        hazard &&
        hazardHit(
            moved,
            hazard,
            ctx.scene.round,
            participants,
            rngOf(ctx),
            ctx.meta.rules,
            ctx.meta.map
        );

    const hazardHitResult =
        hazard && hit
            ? resolveHazardHit(ctx, participants, moved, hazard, hit)
            : null;

    let resolved = {
        participants: hazardHitResult?.participants ?? participants,
        events: [...events, ...(hazardHitResult?.events ?? [])],
    };

    let after = findParticipant(resolved.participants, moved.basicInfo.id);

    if (
        after &&
        isActive(after) &&
        after.battleData.position &&
        (!from || cellKey(from) !== cellKey(after.battleData.position))
    ) {
        const fired = emitAndSettle(
            resolved.participants,
            movedEvent({
                actorId: after.basicInfo.id,
                targetId: after.basicInfo.id,
                forced: false,
            }),
            {
                round: ctx.scene.round,
                rng: rngOf(ctx),
                map: ctx.meta.map,
                rules: ctx.meta.rules,
            }
        );

        if (fired) {
            resolved = {
                participants: fired.participants,
                events: [
                    ...resolved.events,
                    ...(fired.messages.length
                        ? [
                              systemEvent(
                                  ctx.scene.round,
                                  lineText(fired.messages, '; ')
                              ),
                          ]
                        : []),
                ],
            };
            after = findParticipant(resolved.participants, moved.basicInfo.id);
        }
    }

    const map = ctx.meta.map;

    if (
        !trail?.from ||
        !map ||
        !(map.spellZones || hasAnchors(resolved.participants)) ||
        !after ||
        !isActive(after)
    )
        return { ...resolved, pending: ctx.pending, ...scene };

    const zones = zoneMove({
        map,
        participants: resolved.participants,
        moved: after,
        from: trail.from,
        path: trail.path,
        round: ctx.scene.round,
        rng: ctx.rng ?? Math.random,
        rules: ctx.meta.rules,
    });

    return {
        participants: zones.participants,
        events: [
            ...resolved.events,
            ...(zones.messages.length
                ? [systemEvent(ctx.scene.round, lineText(zones.messages, '; '))]
                : []),
        ],
        pending: ctx.pending,
        ...(zones.map
            ? { scene: { ...scene.scene, map: zones.map } }
            : scene),
    };
}

function resolveHazardHit(
    ctx: BattleMutationContext,
    participants: BattleParticipant[],
    before: BattleParticipant,
    cell: TerrainCell,
    hit: NonNullable<ReturnType<typeof hazardHit>>
): Pick<MutationResult, 'participants' | 'events'> {
    const id = before.basicInfo.id;

    let next = replaceParticipant(hit.participants, hit.participant);

    const messages = [hit.message, ...hit.consequences];

    for (const event of hit.events) {
        const r = emitAndSettle(next, event, {
            round: ctx.scene.round,
            rng: rngOf(ctx),
            map: ctx.meta.map,
            rules: ctx.meta.rules,
        });

        if (!r) continue;

        next = r.participants;
        messages.push(...r.messages);
    }

    if (!isActive(hit.participant)) {
        const downed = resolveDowned(
            next,
            { victimId: id, actorId: null },
            { round: ctx.scene.round, rng: rngOf(ctx), rules: ctx.meta.rules }
        );

        next = downed.participants;
        messages.push(...downed.messages);
    }

    const hp = (findParticipant(next, id) ?? hit.participant).combatStats
        .currentHp;

    const oldHp = before.combatStats.currentHp;

    const moveText = logFields(lineText(messages, '; '));

    const event: NewBattleEvent = {
        type: 'ability',
        round: ctx.scene.round,
        actorId: id,
        targets: [],
        hpChanges: [
            {
                participantId: id,
                participantName: before.basicInfo.name,
                oldHp,
                newHp: hp,
                change: oldHp - hp,
            },
        ],
        resultText: moveText.resultText,
        details: {
            actorName: before.basicInfo.name,
            actorSide: before.basicInfo.side,
            ...(moveText.log && { log: moveText.log }),
            actionDetails: {
                hazard: {
                    label: hazardLabel(cell.label),
                    damageType: cell.damage?.type ?? '',
                    damage: hit.damage,
                },
                damageRolls: [
                    {
                        dice:
                            cell.damage?.dice ??
                            String(cell.damage?.amount ?? 0),
                        results: [],
                        total: hit.damage,
                        damageType: cell.damage?.type ?? '',
                    },
                ],
            },
        },
    };

    return { participants: next, events: [event] };
}
