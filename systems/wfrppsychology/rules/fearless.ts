
import { resolvedAbilitiesOf } from '@/lib/utils/battle/kit';
import { isGroupMember, traitEffects } from '@/systems/wfrp/rules/public';
import type { BattleParticipant } from '@/types/battle';

/** Unafraid: no Fear or Terror from enemies of the chosen group (p119) */
export const fearlessOf = (
    tester: BattleParticipant,
    source: BattleParticipant
): boolean =>
    traitEffects(resolvedAbilitiesOf(tester)).some(
        (e) => e.kind === 'wfrpFearless' && isGroupMember(tester, source, e.group)
    );
