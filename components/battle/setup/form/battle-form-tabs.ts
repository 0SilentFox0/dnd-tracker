export const BATTLE_FORM_TAB = {
    participants: 'participants',
    map: 'map',
    placement: 'placement',
    plan: 'plan',
} as const;

export type BattleFormTabId =
    (typeof BATTLE_FORM_TAB)[keyof typeof BATTLE_FORM_TAB];

export const battleFormId = (isEdit: boolean) =>
    isEdit ? 'battle-edit-form' : 'battle-form';
