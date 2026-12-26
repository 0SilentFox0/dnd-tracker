import { textRef } from '@/lib/i18n/translate/text-ref';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { templateAimAllowed } from '@/lib/utils/battle/grid/areas/template';
import { cellKey, gridOf, inBounds } from '@/lib/utils/battle/grid/geometry';
import { centreCell } from '@/lib/utils/battle/grid/map/scene';
import { isMoveMark } from '@/lib/utils/battle/grid/map/view';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import { pickAttack } from '@/lib/utils/battle/grid/reach/attack-reach';
import { wallsAllowAim } from '@/lib/utils/battle/grid/reach/sight';
import { aimView, enemyAt } from '@/lib/utils/battle/interaction/aim-view';
import type {
    MapClick,
    MapPick,
    SceneState,
} from '@/lib/utils/battle/interaction/types';
import { isHostile, modeAimHiddenText } from '@/lib/utils/battle/modes/engine';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

function aimClick(s: SceneState, p: GridPoint): MapClick {
    const { aim, aimCaster, map, participants, rules } = s;

    const grid = gridOf(map);

    if (
        !aim ||
        !aimCaster ||
        !templateAimAllowed(
            cellsOf(aimCaster, grid),
            aim.template,
            p,
            aim.range,
            rules,
            grid
        )
    )
        return { kind: 'reject', reason: textRef(REJECT.outOfRange) };

    const hidden = modeAimHiddenText(map, aimCaster, p);

    if (hidden) return { kind: 'reject', reason: hidden };

    if (!wallsAllowAim(map, aimCaster, p))
        return { kind: 'reject', reason: textRef(REJECT.targetUnreachable) };

    return aimView({ map, participants, rules }, aim, p)
        ? { kind: 'aim', cell: p }
        : { kind: 'reject', reason: textRef(REJECT.pickDirection) };
}

export function pickClick(pick: MapPick | null, id: string): MapClick {
    const entry = pick?.targets.find((t) => t.id === id);

    if (!entry || entry.filteredOut)
        return { kind: 'reject', reason: textRef(REJECT.badSpellTarget) };

    return entry.reachable
        ? { kind: 'pick', id }
        : { kind: 'reject', reason: textRef(REJECT.outOfRange) };
}

function attackClick(
    s: SceneState,
    target: BattleParticipant
): MapClick | null {
    const { map, participants, rules, marks, attacks, actor } = s;

    const { current } = actor;

    if (
        !actor.canAct ||
        !s.canAttack ||
        !current ||
        !isHostile(map, current, target) ||
        !isOnMap(target)
    )
        return null;

    const mark = marks.get(cellKey(cellsOf(target, gridOf(map))[0]));

    if (mark !== 'target' && mark !== 'invalid-target') return null;

    const { attack, error } = pickAttack(
        map,
        participants,
        current,
        attacks ?? [],
        target,
        rules
    );

    return mark === 'target'
        ? {
              kind: 'attack',
              targetId: target.basicInfo.id,
              ...(attack && { attackId: attack.id ?? attack.name }),
          }
        : {
              kind: 'reject',
              reason: error ?? textRef(REJECT.targetUnreachable),
          };
}

export function tokenClickOf(s: SceneState, id: string): MapClick {
    if (s.tool) return { kind: 'none' };

    const target = findParticipant(s.participants, id);

    if (s.placing)
        return target && isOnMap(target)
            ? { kind: 'arm', id }
            : { kind: 'none' };

    if (s.aim)
        return target && isOnMap(target)
            ? aimClick(s, centreCell(target, gridOf(s.map)))
            : { kind: 'none' };

    if (s.pick) return pickClick(s.pick, id);

    return (target && attackClick(s, target)) ?? { kind: 'select', id };
}

function placeClick(s: SceneState, p: GridPoint): MapClick {
    const placed = s.placingId
        ? findParticipant(s.participants, s.placingId)
        : undefined;

    return placed && isOnMap(placed)
        ? {
              kind: 'move',
              participantId: placed.basicInfo.id,
              to: p,
              free: true,
          }
        : { kind: 'none' };
}

export function cellClickOf(s: SceneState, p: GridPoint): MapClick {
    if (s.tool) return { kind: 'none' };

    if (s.placing) return placeClick(s, p);

    if (s.aim) return aimClick(s, p);

    const key = cellKey(p);

    const { current, canAct } = s.actor;

    if (s.pick) {
        const occupant = s.seen.find(
            (x) =>
                isOnMap(x) &&
                cellsOf(x, gridOf(s.map)).some((c) => cellKey(c) === key)
        );

        return occupant
            ? tokenClickOf(s, occupant.basicInfo.id)
            : { kind: 'none' };
    }

    const mark = s.marks.get(key);

    if (
        current &&
        isOnMap(current) &&
        cellsOf(current, gridOf(s.map)).some((c) => cellKey(c) === key)
    )
        return { kind: 'select', id: current.basicInfo.id };

    if (canAct && current && isMoveMark(mark))
        return {
            kind: 'move',
            participantId: current.basicInfo.id,
            to: s.steps?.get(key)?.anchor ?? p,
            free: false,
        };

    if (mark === 'target' || mark === 'invalid-target') {
        const occupant = enemyAt(s.map, s.participants, current, key);

        if (occupant) return tokenClickOf(s, occupant.basicInfo.id);
    }

    return invalidMoveClick(s, p, key);
}

function invalidMoveClick(s: SceneState, p: GridPoint, key: string): MapClick {
    const { current, canAct, isMyTurn, isDM, viewer } = s.actor;

    if (!current || !inBounds(s.map, p)) return { kind: 'none' };

    if (!canAct && isMyTurn) return { kind: 'none' };

    if (canAct) {
        if (!s.steps || s.marks.has(key)) return { kind: 'none' };

        const occupied = s.seen.some(
            (x) =>
                isOnMap(x) &&
                cellsOf(x, gridOf(s.map)).some((c) => cellKey(c) === key)
        );

        return {
            kind: 'reject',
            reason: textRef(
                occupied ? REJECT.mapOccupied : REJECT.moveOutOfReach
            ),
        };
    }

    const owns =
        !isDM &&
        !!viewer.userId &&
        s.participants.some(
            (x) => isOnMap(x) && x.basicInfo.controlledBy === viewer.userId
        );

    return owns
        ? { kind: 'reject', reason: textRef(REJECT.moveNotYourTurn) }
        : { kind: 'none' };
}
