import type { MutationResult } from './types';

import { BattleStatus } from '@/lib/constants/battle';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { forcedSkipsTurn } from '@/lib/utils/abilities/registry/effects/forced';
import { hasOpenChecks } from '@/lib/utils/battle/checks/queue';
import { reserveOf } from '@/lib/utils/battle/participant/reserve';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import { battleActionToEvent, type LoadedBattle } from '@/lib/utils/battle/store';
import { currentMapOf } from '@/lib/utils/battle/store/current-map';
import { advanceTurn, resumeForcedTurn } from '@/lib/utils/battle/turn/advance-turn';
import { berserkBonusOf } from '@/lib/utils/battle/turn/berserk';
import { withTurnResume } from '@/lib/utils/battle/turn/check-pause';
import {
    checkVictoryConditions,
    planHolds,
} from '@/lib/utils/battle/turn/victory';
import type { BattleParticipant } from '@/types/battle';

const playsItself = (p: BattleParticipant): boolean =>
    berserkBonusOf(p) !== undefined ||
    p.battleData.forcedAction?.action === 'attackRandom';

/** Runs after every mutation: whoever closes the last check (a roll or a DM tool) lets the held turn go on. */
export function settleCheckPause(
    loaded: LoadedBattle,
    mutated: MutationResult,
    rng: Rng
): MutationResult {
    const scene = applyScenePatch(loaded.scene, mutated.scene ?? {});

    if (scene.status !== BattleStatus.ACTIVE || mutated.history) return mutated;

    const { participants, pending } = mutated;

    const current = participants[scene.turnIndex];

    const moved =
        scene.round !== loaded.scene.round ||
        scene.turnIndex !== loaded.scene.turnIndex ||
        scene.status !== loaded.scene.status;

    if (hasOpenChecks(participants)) {
        // a turn that began outside the loop (battle start) is held the same way
        return moved && current && !current.battleData.turnResume
            ? {
                  ...mutated,
                  participants: withTurnResume(
                      participants,
                      scene.turnIndex,
                      'forced'
                  ),
              }
            : mutated;
    }

    const held = current?.battleData.turnResume;

    // the turn timer does not run while people roll: the turn that stays gets its time again
    const answered =
        !moved && hasOpenChecks(loaded.participants)
            ? {
                  ...mutated,
                  scene: { ...mutated.scene, turnStartedAt: new Date() },
              }
            : mutated;

    // a crit choice or a reaction window goes first; the next mutation comes back here
    if (!held || scene.pendingChoice) return answered;

    const released = withTurnResume(participants, scene.turnIndex, undefined);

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
        forcedSkipsTurn(current.battleData.forcedAction?.action) ||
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
