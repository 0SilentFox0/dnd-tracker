import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { movedEvent } from '@/lib/utils/abilities/engine/core/run/event-builders';
import type {
    EffectApplyInput,
    EffectApplyResult,
} from '@/lib/utils/abilities/registry/effects/types';
import type { Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import { freeFromGrappler } from '@/lib/utils/battle/conditions/grapple-links';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { forceMove } from '@/lib/utils/battle/grid/movement/push';
import {
    hazardHit,
    hazardUnder,
} from '@/lib/utils/battle/grid/obstacles/hazard';
import { isOnMap } from '@/lib/utils/battle/grid/occupancy';
import { isAdjacentOnMap } from '@/lib/utils/battle/grid/reach/adjacency';
import { teleportBlocked } from '@/lib/utils/battle/spell/zones/teleport';
import type { AbilityEvent } from '@/types/abilities';
import type { LogLine } from '@/types/text';

type PushEffect = Extract<Effect, { kind: 'push' }>;

const logKeyOf = (e: PushEffect) =>
    e.teleport
        ? 'teleportTarget'
        : e.mode === 'toward'
          ? 'pull'
          : e.mode === 'toCell'
            ? 'moveTo'
            : 'pushed';

export const describePush = (e: PushEffect): Segment[] => [
    seg(
        `summary.effects.${
            e.teleport
                ? 'teleportTo'
                : e.mode === 'toward'
                  ? 'pull'
                  : e.mode === 'toCell'
                    ? 'moveTo'
                    : 'push'
        }`,
        { feet: e.feet }
    ),
];

/** The hazard of the cell the pushed one lands on */
function arrivalHit(
    { ctx }: EffectApplyInput<PushEffect>,
    map: NonNullable<EffectApplyInput<PushEffect>['ctx']['map']>,
    ps: EffectApplyInput<PushEffect>['participants'],
    moved: EffectApplyInput<PushEffect>['participants'][number]
) {
    const cell = hazardUnder(map, moved, undefined, {
        participants: ps,
        rules: ctx.rules,
    });

    return (
        cell && hazardHit(moved, cell, ctx.round, ps, ctx.rng, ctx.rules, map)
    );
}

const noMap = (
    participants: EffectApplyResult['participants'],
    ability: EffectApplyInput['ability']
): EffectApplyResult => ({
    participants,
    messages: [
        textRef('abilityText.log.pushNoMap', {
            ability: abilityLabel(ability),
        }),
    ],
});

export function applyPush(
    input: EffectApplyInput<PushEffect>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    const map = ctx.map;

    const cellFeet = cellFeetOf(ctx.rules);

    const origin = owner?.battleData.position;

    if (!map || !origin) return noMap(ps, ability);

    const eventCell =
        'targetCell' in input.event ? input.event.targetCell : undefined;

    const messages: LogLine[] = [];

    const downed: EffectApplyResult['downed'] = [];

    const events: AbilityEvent[] = [];

    for (const id of input.targetIds) {
        const target = findParticipant(ps, id);

        if (
            !target ||
            !isActive(target) ||
            !isOnMap(target) ||
            id === input.ownerId
        )
            continue;

        const ward = effect.teleport
            ? teleportBlocked(
                  map,
                  ps,
                  target,
                  target.battleData.position,
                  ctx.aim ?? eventCell,
                  { rules: ctx.rules, rng: ctx.rng, round: ctx.round }
              )
            : undefined;

        if (ward) {
            ps = ward.participants;

            if (ward.blocked) {
                messages.push(...ward.lines);
                continue;
            }
        }

        const { position, steps } = forceMove(map, ps, target, {
            mode: effect.mode ?? 'away',
            from: origin,
            to: ctx.aim ?? eventCell,
            cells: effect.feet / cellFeet,
            teleport: effect.teleport,
            nearest: effect.landNear,
            rules: ctx.rules,
        });

        if (steps === 0) {
            messages.push(
                textRef('abilityText.log.pushNowhere', {
                    target: target.basicInfo.name,
                })
            );
            continue;
        }

        const current = findParticipant(ps, id) ?? target;

        const flung = {
            ...current,
            battleData: { ...current.battleData, position },
        };

        const moved =
            owner && !isAdjacentOnMap(map, owner, flung)
                ? freeFromGrappler(flung, input.ownerId)
                : flung;

        ps = replaceParticipant(ps, moved);
        messages.push(
            textRef(`abilityText.log.${logKeyOf(effect)}`, {
                ability: abilityLabel(ability),
                target: target.basicInfo.name,
                feet: steps * cellFeet,
            })
        );

        events.push(
            movedEvent({
                actorId: input.ownerId,
                targetId: id,
                forced: true,
            })
        );

        const hit = arrivalHit(input, map, ps, moved);

        if (!hit) continue;

        ps = replaceParticipant(hit.participants, hit.participant);
        messages.push(hit.message, ...hit.consequences);
        events.push(...hit.events);

        if (!isActive(hit.participant))
            downed.push({ victimId: id, actorId: input.ownerId });
    }

    return { participants: ps, messages, downed, events };
}
