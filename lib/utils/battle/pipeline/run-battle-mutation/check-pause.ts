import type { MutationResult } from './types';

import { BattleStatus } from '@/lib/constants/battle';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { hasOpenChecks } from '@/lib/utils/battle/checks/queue';
import { reserveOf } from '@/lib/utils/battle/participant/presence/reserve';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import {
    battleActionToEvent,
    type BattleSceneState,
    type LoadedBattle,
} from '@/lib/utils/battle/store';
import { currentMapOf } from '@/lib/utils/battle/store/current-map';
import { advanceTurn, resumeForcedTurn } from '@/lib/utils/battle/turn/advance-turn';
import { berserkBonusOf } from '@/lib/utils/battle/turn/berserk';
import {
    withTurnPause,
    withTurnResume,
} from '@/lib/utils/battle/turn/check-pause';
import { losesTurn } from '@/lib/utils/battle/turn/start/mechanic-turn';
import {
    checkVictoryConditions,
    planHolds,
} from '@/lib/utils/battle/turn/victory/victory';
import type { BattleParticipant } from '@/types/battle';

const playsItself = (p: BattleParticipant): boolean =>
    berserkBonusOf(p) !== undefined ||
    p.battleData.forcedAction?.action === 'attackRandom';

// by id: a reorder swaps who stands at the index, a newcomer only shifts it
const idAt = (ps: readonly BattleParticipant[], index: number) =>
    ps[index]?.basicInfo.id;

/** Runs after every mutation: whoever closes the last check (a roll or a DM tool) lets the held turn go on. */
export function settleCheckPause(
    loaded: LoadedBattle,
    mutated: MutationResult,
    rng: Rng
): MutationResult {
    const scene = applyScenePatch(loaded.scene, mutated.scene ?? {});

    const starts =
        loaded.scene.status === BattleStatus.PREPARED &&
        scene.status === BattleStatus.ACTIVE;

    // rollback and reset bring back or empty the state: an old stamp means nothing
    const restored = !!mutated.history && !starts;

    if (scene.status !== BattleStatus.ACTIVE || restored)
        return {
            ...mutated,
            participants: withTurnPause(mutated.participants, -1),
        };

    const moved =
        scene.round !== loaded.scene.round ||
        idAt(mutated.participants, scene.turnIndex) !==
            idAt(loaded.participants, loaded.scene.turnIndex) ||
        scene.status !== loaded.scene.status;

    return hasOpenChecks(mutated.participants)
        ? pauseTurn(mutated, scene.turnIndex, moved)
        : releaseTurn(loaded, mutated, { scene, moved, rng });
}

function pauseTurn(
    mutated: MutationResult,
    turnIndex: number,
    moved: boolean
): MutationResult {
    const current = mutated.participants[turnIndex];

    const at =
        (moved ? undefined : current?.battleData.turnPausedAt) ?? Date.now();

    const participants = withTurnPause(mutated.participants, turnIndex, at);

    // a turn that began outside the loop (battle start) is held the same way
    return {
        ...mutated,
        participants:
            moved && current && !current.battleData.turnResume
                ? withTurnResume(participants, turnIndex, 'forced')
                : participants,
    };
}

/** The turn that stays gets back the time its timer ran while people rolled. */
function withTimerBack(
    loaded: LoadedBattle,
    mutated: MutationResult,
    pausedAt: number | undefined
): MutationResult {
    const startedAt = loaded.scene.turnStartedAt?.getTime();

    const now = Date.now();

    const turnStartedAt = new Date(
        startedAt === undefined || pausedAt === undefined
            ? now
            : Math.min(now, startedAt + now - pausedAt)
    );

    return { ...mutated, scene: { ...mutated.scene, turnStartedAt } };
}

function releaseTurn(
    loaded: LoadedBattle,
    mutated: MutationResult,
    now: { scene: BattleSceneState; moved: boolean; rng: Rng }
): MutationResult {
    const { scene, moved, rng } = now;

    const { pending } = mutated;

    const current = mutated.participants[scene.turnIndex];

    const unstamped = withTurnPause(mutated.participants, -1);

    const cleared = { ...mutated, participants: unstamped };

    const answered =
        !moved && hasOpenChecks(loaded.participants)
            ? withTimerBack(loaded, cleared, current?.battleData.turnPausedAt)
            : cleared;

    const held = current?.battleData.turnResume;

    // a crit choice or a reaction window goes first; the next mutation comes back here
    if (!held || scene.pendingChoice) return answered;

    const released = withTurnResume(unstamped, scene.turnIndex, undefined);

    const hold = planHolds(mutated.scene?.plan ?? loaded.meta.plan);

    const rules = loaded.meta.rules;

    const done = { ...answered, participants: released };

    if (
        checkVictoryConditions(released, reserveOf(pending), rules, { hold })
            .result
    )
        return done;

    const passes =
        held === 'advance' ||
        losesTurn(current) ||
        !isActive(current);

    if (!passes && !playsItself(current)) return done;

    const out = (passes ? advanceTurn : resumeForcedTurn)({
        participants: released,
        pending,
        // the actions of this mutation are already in the log
        scene: { ...scene, eventSeq: scene.eventSeq + mutated.events.length },
        rng,
        map: currentMapOf(mutated.scene, loaded.meta.map),
        rules,
        hold,
    });

    return {
        ...answered,
        participants: out.participants,
        pending: out.pending,
        scene: { ...answered.scene, ...out.scene },
        events: [...mutated.events, ...out.actions.map(battleActionToEvent)],
    };
}
