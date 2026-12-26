import {
    type DisguiseOf,
    maskEffectMap,
    maskParticipantBy,
    maskQueueBy,
} from './illusion-mask';
import { idOf, type MazeView } from './view';

import {
    DM_ACTOR,
    ParticipantSide,
    SYSTEM_ACTOR,
} from '@/lib/constants/battle';
import { sitOutKnownTo } from '@/lib/utils/battle/turn/sit-out-entry';
import {
    filterQueueByView,
    type QueueEntry,
} from '@/lib/utils/battle/view/queue';
import { renameAction } from '@/lib/utils/battle/view/rename';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';

export const MAZE_UNKNOWN_NAME = '???';

const hidesFrom = (view: MazeView | null | undefined): view is MazeView =>
    view?.role === 'player';

const knows = (view: MazeView, id: string) =>
    view.visibleIds.has(id) || view.ownIds.has(id);

const SERVICE_ACTORS: ReadonlySet<string> = new Set([
    DM_ACTOR.actorId,
    SYSTEM_ACTOR.actorId,
]);

export const mazeVisible = (
    view: MazeView | null | undefined,
    p: BattleParticipant
): boolean => !hidesFrom(view) || knows(view, idOf(p));

export const visibleParticipants = (
    view: MazeView | null | undefined,
    list: BattleParticipant[]
): BattleParticipant[] =>
    hidesFrom(view) ? list.filter((p) => knows(view, idOf(p))) : list;

const anyTargetKnown = (
    view: MazeView,
    e: BattleAction,
    known: (id: string) => boolean
) => (e.targets ?? []).some((t) => known(t.participantId));

export function mazeLogVisible(
    view: MazeView | null | undefined,
    e: BattleAction
): boolean {
    const kind = e.actionDetails?.mazeEvent;

    if (kind === 'reshuffle') return false;

    if (!hidesFrom(view)) return true;

    if (kind === 'op') return false;

    if (kind === 'spotted') return view.ownIds.has(e.actorId);

    if (SERVICE_ACTORS.has(e.actorId))
        return (
            !e.targets?.length ||
            anyTargetKnown(view, e, (id) => knows(view, id))
        );

    return (
        knows(view, e.actorId) ||
        anyTargetKnown(view, e, (id) => view.ownIds.has(id))
    );
}

export function mazeFxVisible(
    view: MazeView | null | undefined,
    e: BattleAction
): boolean {
    if (!hidesFrom(view)) return true;

    if (e.actionDetails?.mazeEvent) return false;

    return (
        knows(view, e.actorId) ||
        anyTargetKnown(view, e, (id) => knows(view, id))
    );
}

export function maskMazeFxAction(
    view: MazeView | null | undefined,
    action: BattleAction
): BattleAction {
    const renamed = view?.disguiseOf
        ? renameAction(action, view.disguiseOf, view.disguiseNames)
        : action;

    if (!hidesFrom(view)) return renamed;

    const e = sitOutKnownTo(renamed, (id) => knows(view, id));

    const name = (id: string, current: string) =>
        knows(view, id) ? current : MAZE_UNKNOWN_NAME;

    const rolls = e.actionDetails?.diceRolls;

    return {
        ...e,
        actorName: name(e.actorId, e.actorName),
        targets: (e.targets ?? []).map((t) => ({
            ...t,
            participantName: name(t.participantId, t.participantName),
        })),
        hpChanges: (e.hpChanges ?? []).map((h) => ({
            ...h,
            participantName: name(h.participantId, h.participantName),
        })),
        ...(rolls && {
            actionDetails: {
                ...e.actionDetails,
                diceRolls: rolls.filter(
                    (g) => g.kind !== 'save' || knows(view, g.rollerId)
                ),
            },
        }),
    };
}

export interface MazeMaskable {
    effects?: ReadonlyMap<string, ActiveEffect[]>;
    battle: {
        battleLog?: BattleAction[];
        initiativeOrder?: BattleParticipant[];
    };
    turn: { current: BattleParticipant | null; queue: QueueEntry[] };
    roster: { allies: BattleParticipant[]; enemies: BattleParticipant[] };
}

export function maskMazeScene<T extends MazeMaskable>(
    input: T,
    view: MazeView | null | undefined
): T {
    const scene = view?.disguiseOf
        ? disguiseScene(input, view.disguiseOf, view.disguiseNames)
        : input;

    if (!hidesFrom(view)) {
        const log = scene.battle.battleLog ?? [];

        return view && log.some((e) => !mazeLogVisible(view, e))
            ? {
                  ...scene,
                  battle: {
                      ...scene.battle,
                      battleLog: log.filter((e) => mazeLogVisible(view, e)),
                  },
              }
            : scene;
    }

    const { current } = scene.turn;

    const masked =
        current && !knows(view, idOf(current))
            ? {
                  ...current,
                  basicInfo: {
                      ...current.basicInfo,
                      name: MAZE_UNKNOWN_NAME,
                      avatar: undefined,
                  },
              }
            : current;

    return {
        ...scene,
        battle: {
            ...scene.battle,
            battleLog: (scene.battle.battleLog ?? [])
                .filter((e) => mazeLogVisible(view, e))
                .map((e) => sitOutKnownTo(e, (id) => knows(view, id))),
        },
        turn: {
            ...scene.turn,
            current: masked,
            queue: filterQueueByView(scene.turn.queue, view),
        },
        roster: {
            ...scene.roster,
            allies: visibleParticipants(view, scene.roster.allies),
            enemies: visibleParticipants(view, scene.roster.enemies),
        },
    } as T;
}

function disguiseScene<T extends MazeMaskable>(
    scene: T,
    disguiseOf: DisguiseOf,
    names?: ReadonlyMap<string, string>
): T {
    const by = (list: BattleParticipant[]) =>
        list.map((p) => maskParticipantBy(p, disguiseOf, names));

    const { current } = scene.turn;

    const { initiativeOrder } = scene.battle;

    const everyone = by([...scene.roster.allies, ...scene.roster.enemies]);

    return {
        ...scene,
        ...(scene.effects && {
            effects: maskEffectMap(scene.effects, disguiseOf, names),
        }),
        battle: {
            ...scene.battle,
            battleLog: (scene.battle.battleLog ?? []).map((e) =>
                renameAction(e, disguiseOf, names)
            ),
            ...(initiativeOrder && { initiativeOrder: by(initiativeOrder) }),
        },
        turn: {
            ...scene.turn,
            current: current && maskParticipantBy(current, disguiseOf, names),
            queue: maskQueueBy(scene.turn.queue, disguiseOf, names),
        },
        roster: {
            ...scene.roster,
            allies: everyone.filter(
                (p) => p.basicInfo.side === ParticipantSide.ALLY
            ),
            enemies: everyone.filter(
                (p) => p.basicInfo.side !== ParticipantSide.ALLY
            ),
        },
    } as T;
}
