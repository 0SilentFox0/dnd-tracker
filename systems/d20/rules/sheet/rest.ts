import type {
    SheetRestCtx,
    SheetRestPart,
} from '@/lib/utils/rules/systems/types';
import { d20Entries } from '@/systems/d20/rules/classes/entries';
import {
    type ArcaneRecoveryOffer,
    arcaneRecoveryOffer,
    type ArcaneRecoveryView,
} from '@/systems/d20/rules/rest/arcane-recovery';
import { hitDicePool } from '@/systems/d20/rules/rest/hit-dice';

function viewOf({ key: _key, ...view }: ArcaneRecoveryOffer) {
    return view satisfies ArcaneRecoveryView;
}

export function d20SheetRest({
    participant,
    classes,
    resources: r,
    persist,
}: SheetRestCtx): SheetRestPart {
    const offer = persist ? arcaneRecoveryOffer(participant, r) : null;

    return {
        exhaustion: r.exhaustion ?? 0,
        hitDice: persist
            ? hitDicePool([...d20Entries(classes)]).map((e) => ({
                  classId: e.classId,
                  name: e.name,
                  die: e.die,
                  total: e.level,
                  spent: Math.min(e.level, r.hitDiceSpent?.[e.classId] ?? 0),
              }))
            : [],
        arcaneRecovery: offer && viewOf(offer),
    };
}
