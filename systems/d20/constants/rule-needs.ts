const saves = (id: string) => ({ id, needs: 'saves' }) as const;

const slots = (id: string) => ({ id, needs: 'slots' }) as const;

/** Field names and vocabulary words that mean nothing without saving throws or spell slots */
export const D20_RULE_NEEDS = [
    saves('save'),
    saves('saveEnds'),
    saves('cureSave'),
    saves('repeatSave'),
    saves('saveAdvantage'),
    saves('saveDisadvantage'),
    saves('autoFailSave'),
    saves('evasion'),
    saves('savingThrow'),
    saves('saveResult'),
    saves('saveResolved'),
    saves('failedSave'),
    saves('escape'),
    saves('fireBurst'),
    slots('restoreSpellSlot'),
    slots('restoreSpellSlotLevels'),
    slots('drainSpellSlot'),
    slots('spellSlots'),
] as const;
