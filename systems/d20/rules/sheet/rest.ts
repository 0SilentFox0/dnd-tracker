import type {
    SheetRestCtx,
    SheetRestPart,
} from '@/lib/utils/rules/systems/types';
import { d20Entries } from '@/systems/d20/rules/classes/entries';
import { arcaneRecoveryOffer } from '@/systems/d20/rules/rest/arcane-recovery';
import { hitDicePool } from '@/systems/d20/rules/rest/hit-dice';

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
        arcaneRecovery: offer && {
            budget: offer.budget,
            maxSlotLevel: offer.maxSlotLevel,
            used: offer.used,
            slots: offer.slots,
        },
    };
}
