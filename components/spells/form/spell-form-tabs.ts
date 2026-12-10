export const SPELL_FORM_TAB = {
    basic: 'basic',
    roll: 'roll',
    effects: 'effects',
    mechanics: 'mechanics',
    animation: 'animation',
    element: 'element',
    aura: 'aura',
    extra: 'extra',
    lore: 'lore',
} as const;

export type SpellFormTabId =
    (typeof SPELL_FORM_TAB)[keyof typeof SPELL_FORM_TAB];

export const SPELL_FORM_ID = 'spell-form';
