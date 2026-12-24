import { arcaneRecoveryOffer } from '@/lib/utils/characters/resources/arcane-recovery';
import { hitDicePool } from '@/lib/utils/characters/resources/hit-dice';
import type {
    SheetRestCtx,
    SheetRestPart,
} from '@/lib/utils/rules/systems/types';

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
            ? hitDicePool(classes).map((e) => ({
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
