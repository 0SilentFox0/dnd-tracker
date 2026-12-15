export const BATTLE_FORM_TAB = {
    participants: 'participants',
    map: 'map',
    placement: 'placement',
    plan: 'plan',
} as const;

export type BattleFormTabId =
    (typeof BATTLE_FORM_TAB)[keyof typeof BATTLE_FORM_TAB];

// no sticky footer any more: the phone roster bar sits at the viewport bottom
export const BATTLE_SETUP_PAGE_CLASS = 'max-w-page max-sm:[--hud-form-footer-h:0px]';

export const battleFormId = (isEdit: boolean) =>
    isEdit ? 'battle-edit-form' : 'battle-form';
