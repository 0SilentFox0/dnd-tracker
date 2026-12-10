export const CORE_ACTION_KEYS = [
    'dash',
    'disengage',
    'dodge',
    'help',
    'freeAlly',
    'hide',
    'ready',
    'standUp',
    'grapple',
    'shove',
    'escape',
    'saveAgain',
    'study',
    'breakFree',
    'stanch',
] as const;

export type CoreActionKey = (typeof CORE_ACTION_KEYS)[number];
