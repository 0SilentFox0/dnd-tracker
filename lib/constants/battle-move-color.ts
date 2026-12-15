export const MOVE_COLORS = [
    { key: 'cyan', hex: '#38d6e8' },
    { key: 'blue', hex: '#5b9dff' },
    { key: 'violet', hex: '#a77bff' },
    { key: 'pink', hex: '#f060c8' },
    { key: 'red', hex: '#ff5d5d' },
    { key: 'orange', hex: '#ff9a3c' },
    { key: 'yellow', hex: '#ffd84a' },
    { key: 'white', hex: '#f4f4f4' },
] as const;

export type MoveColorKey = (typeof MOVE_COLORS)[number]['key'];
