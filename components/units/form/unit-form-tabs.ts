export const UNIT_FORM_TAB = {
    basic: 'basic',
    combat: 'combat',
    actions: 'actions',
    traits: 'traits',
    lore: 'lore',
    magic: 'magic',
} as const;

export type UnitFormTabId = (typeof UNIT_FORM_TAB)[keyof typeof UNIT_FORM_TAB];
export const UNIT_FORM_ID = 'unit-form';
