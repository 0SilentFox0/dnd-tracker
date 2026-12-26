import { upgradeReadyMechanics } from './upgrade-ready-mechanics';
import { upgradeBattleScales } from './upgrade-ready-scales';

import type { Ruleset } from '@/lib/utils/rules';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';

/** A participant read from storage in today's form; the scene may lose a check the participant had pending */
export function upgradeStored<
    S extends { sceneState?: SystemSlot | undefined },
>(participant: BattleParticipant, scene: S, rules: Ruleset) {
    const scaled = upgradeBattleScales(participant, scene, rules);

    return {
        scene: scaled.scene,
        participant: upgradeReadyMechanics(scaled.participant, rules),
    };
}
