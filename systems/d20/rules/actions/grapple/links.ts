import {
    canStand,
    findParticipant,
    hasCondition,
    isActive,
    isAdjacentOnMap,
    removeEffects,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

const GRAPPLE_KEY_PREFIX = 'core:grapple:';

export const grappleKey = (grapplerId: string) =>
    `${GRAPPLE_KEY_PREFIX}${grapplerId}`;

export function grappledBy(
    ps: BattleParticipant[],
    grapplerId: string
): BattleParticipant[] {
    return ps.filter((p) =>
        p.battleData.activeEffects.some(
            (e) => e.abilityKey === grappleKey(grapplerId)
        )
    );
}

export function releaseGrapples(
    ps: BattleParticipant[],
    grapplerId: string,
    reason: LogLine,
    only?: string
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const grappler = findParticipant(ps, grapplerId);

    let next = ps;

    const messages: LogLine[] = [];

    for (const target of grappledBy(ps, grapplerId)) {
        if (only && target.basicInfo.id !== only) continue;

        const { participant } = removeEffects(
            target,
            (e) => e.abilityKey === grappleKey(grapplerId)
        );

        next = replaceParticipant(next, participant);
        messages.push(
            textRef('battleActions.grapple.release', {
                name:
                    grappler?.basicInfo.name ??
                    textRef('battleActions.grapple.grappler'),
                target: target.basicInfo.name,
                reason: reason
                    ? textRef('battleActions.grapple.releaseReason', { reason })
                    : '',
            })
        );
    }

    return { participants: next, messages };
}

const isGrappleEffect = (
    e: BattleParticipant['battleData']['activeEffects'][number]
) => !!e.abilityKey?.startsWith(GRAPPLE_KEY_PREFIX);

function grapplerIds(p: BattleParticipant): Set<string> {
    const ids = new Set<string>();

    for (const { abilityKey } of p.battleData.activeEffects)
        if (abilityKey?.startsWith(GRAPPLE_KEY_PREFIX))
            ids.add(abilityKey.slice(GRAPPLE_KEY_PREFIX.length));

    return ids;
}

export function releaseInvalidGrapples(
    ps: BattleParticipant[],
    map?: BattleMapConfig | null
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const messages: LogLine[] = [];

    if (!ps.some((p) => p.battleData.activeEffects.some(isGrappleEffect)))
        return { participants: ps, messages };

    let next = ps;

    let byId = new Map(ps.map((p) => [p.basicInfo.id, p]));

    for (const target of ps) {
        for (const id of grapplerIds(target)) {
            const grappler = byId.get(id);

            const current = byId.get(target.basicInfo.id) ?? target;

            const gone =
                !grappler ||
                !isActive(grappler) ||
                hasCondition(grappler, 'incapacitated');

            const apart =
                !!map &&
                !!grappler &&
                !!grappler.battleData.position &&
                !!current.battleData.position &&
                !isAdjacentOnMap(map, grappler, current);

            if (!gone && !apart) continue;

            const out = releaseGrapples(
                next,
                id,
                textRef(
                    gone
                        ? 'battleActions.grapple.reasons.gone'
                        : 'battleActions.grapple.reasons.apart'
                ),
                target.basicInfo.id
            );

            next = out.participants;
            byId = new Map(next.map((p) => [p.basicInfo.id, p]));
            messages.push(...out.messages);
        }
    }

    return { participants: next, messages };
}

export interface DragPlan {
    targets: { id: string; cell: GridPoint }[];
    blocked: string[];
}

export function planDrag(input: {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    mover: BattleParticipant;
    to: GridPoint;
    path: GridPoint[] | null;
}): DragPlan | null {
    const { map, participants, mover, to, path } = input;

    const start = mover.battleData.position;

    const grabbed = grappledBy(participants, mover.basicInfo.id).filter(
        (t) => isActive(t) && t.battleData.position
    );

    if (!start || !grabbed.length || !path) return null;

    const cell = path.length > 1 ? path[path.length - 2] : start;

    const movedMover = {
        ...mover,
        battleData: { ...mover.battleData, position: to },
    };

    const moved = replaceParticipant(participants, movedMover);

    const plan: DragPlan = { targets: [], blocked: [] };

    let taken = moved;

    for (const t of grabbed) {
        const placed = {
            ...t,
            battleData: { ...t.battleData, position: cell },
        };

        const free = canStand(map, taken, t, cell);

        const adjacent = free && isAdjacentOnMap(map, movedMover, placed);

        if (adjacent) {
            plan.targets.push({ id: t.basicInfo.id, cell });
            taken = replaceParticipant(taken, placed);
        } else plan.blocked.push(t.basicInfo.id);
    }

    return plan;
}
