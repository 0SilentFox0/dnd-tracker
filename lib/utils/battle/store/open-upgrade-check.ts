import { moduleEntry } from './upgrade-ready-scales';

import { runAbilityList } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { turnUntouched } from '@/lib/utils/battle/economy/access';
import type { Ruleset } from '@/lib/utils/rules';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import {
    takenOver,
    type Takeover,
} from '@/lib/utils/rules/scales/ready/takeover';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';

interface UpgradeScene {
    status: string;
    round: number;
    turnIndex: number;
    sceneState?: SystemSlot | undefined;
}

// the module asked only before the first act of the turn
const hasActed = (p: BattleParticipant, rules: Ruleset) =>
    !turnUntouched(p, rules) ||
    (p.battleData.movementUsed ?? 0) > 0 ||
    !!p.battleData.returnedThisTurn ||
    !!p.battleData.extraTurnActive;

function mechanicsOf(rules: Ruleset, { scale }: Takeover): Set<string> {
    return new Set(
        rules.customMechanics.list
            .filter((m) => m.ready && READY_MECHANICS[m.ready].scale === scale)
            .map((m) => m.id)
    );
}

/**
 * The module derived an unrolled check from the turn and stored nothing, so the current participant of an old battle
 * gets it on read. Its state entry marks such a battle and goes with the next save; `read` holds it still.
 */
export function openUpgradeCheck(
    participants: BattleParticipant[],
    read: BattleParticipant[],
    scene: UpgradeScene,
    rules: Ruleset
): BattleParticipant[] {
    const current = participants[scene.turnIndex];

    const before = read[scene.turnIndex];

    if (
        scene.status !== 'active' ||
        !current ||
        !before ||
        hasActed(current, rules) ||
        current.battleData.pendingChecks?.length
    )
        return participants;

    const { id } = current.basicInfo;

    let next = participants;

    for (const takeover of takenOver()) {
        const pending = moduleEntry(scene.sceneState, takeover.module)?.pending;

        if (
            !moduleEntry(before.battleData.system, takeover.module) ||
            (pending as { participantId?: unknown } | undefined)
                ?.participantId === id
        )
            continue;

        const mechanics = mechanicsOf(rules, takeover);

        const abilities = current.battleData.resolvedAbilities.filter(
            (a) =>
                a.source.type === 'mechanic' &&
                mechanics.has(a.source.id) &&
                a.rolls === 'player'
        );

        next = runAbilityList(
            next,
            id,
            abilities,
            { type: 'turnStart', actorId: id },
            { round: scene.round, rng: Math.random, rules }
        ).participants;
    }

    return next === participants
        ? participants
        : next.map((p) => (p.basicInfo.id === id ? withStableIds(p) : p));
}

/** A load that shows the check and the load that takes its answer must name it alike */
function withStableIds(p: BattleParticipant): BattleParticipant {
    const { pendingChecks } = p.battleData;

    if (!pendingChecks) return p;

    return {
        ...p,
        battleData: {
            ...p.battleData,
            pendingChecks: pendingChecks.map((c, i) => ({
                ...c,
                id: `old-${p.basicInfo.id}-${i}`.slice(0, 64),
            })),
        },
    };
}
