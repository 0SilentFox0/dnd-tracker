import type { RecoveryEvent } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { CharacterResources } from '@/types/characters/state';

export type { RecoveryEvent };

/** Recovery of the scales kept between battles, `times` steps at once */
export function recoverScales(
    r: CharacterResources,
    _rules: Pick<Ruleset, 'scales'>,
    _on: RecoveryEvent,
    _times = 1
): CharacterResources {
    return r;
}

/** What the sheet keeps of the scales when a battle ends */
export function scalesAfterBattle(
    r: CharacterResources,
    _p: BattleParticipant,
    _rules: Pick<Ruleset, 'scales'>
): CharacterResources {
    return r;
}
