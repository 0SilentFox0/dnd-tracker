import { inGroup } from './passions/table';
import { traitEffects } from './read';

import { resolvedAbilitiesOf } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

/** Unafraid: no Fear or Terror from enemies of the chosen group (p119) */
export const fearlessOf = (
    tester: BattleParticipant,
    source: BattleParticipant
): boolean =>
    traitEffects(resolvedAbilitiesOf(tester)).some(
        (e) => e.kind === 'wfrpFearless' && inGroup(source, e.group)
    );
