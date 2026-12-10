import type {
    DiceFaceKey,
    DiceMaterial,
    DicePresetId,
    DiceStyle,
} from '@/types/dice-style';

export const DICE_FACE_KEYS: readonly DiceFaceKey[] = [
    '4',
    '6',
    '8',
    '10',
    '12',
    '20',
];

export const DICE_MATERIALS: readonly DiceMaterial[] = [
    'plastic',
    'metal',
    'glass',
    'stone',
];

export const DICE_IMAGE_OPACITY = { min: 0.2, max: 1, default: 0.6 } as const;

export const DICE_PRESETS: Record<
    DicePresetId,
    Omit<DiceStyle, 'preset' | 'imageUrl' | 'imageOpacity'>
> = {
    classic: {
        faces: {
            '4': '#2f8f4e',
            '6': '#2f76b8',
            '8': '#b8512a',
            '10': '#7a3fc4',
            '12': '#b8922a',
            '20': '#5a46c8',
        },
        ink: '#ffffff',
        material: 'plastic',
    },
    'dragon-gold': {
        faces: {
            '4': '#c89535',
            '6': '#c28e30',
            '8': '#bb872b',
            '10': '#b58126',
            '12': '#af7b22',
            '20': '#a9751e',
        },
        ink: '#2a1706',
        material: 'metal',
    },
    'ice-crystal': {
        faces: {
            '4': '#8fcff0',
            '6': '#86c8ec',
            '8': '#7dc0e8',
            '10': '#74b8e3',
            '12': '#6bb0de',
            '20': '#62a8d8',
        },
        ink: '#0b2540',
        material: 'glass',
    },
    obsidian: {
        faces: {
            '4': '#1f1d1b',
            '6': '#222120',
            '8': '#252321',
            '10': '#282623',
            '12': '#2b2926',
            '20': '#2e2b28',
        },
        ink: '#e8b95a',
        material: 'stone',
    },
    bone: {
        faces: {
            '4': '#efe3cb',
            '6': '#eadcc1',
            '8': '#e5d6b8',
            '10': '#dfcfae',
            '12': '#d9c8a5',
            '20': '#d3c09c',
        },
        ink: '#4a2e1a',
        material: 'stone',
    },
};

export const CLASSIC_DICE_STYLE: DiceStyle = {
    preset: 'classic',
    ...DICE_PRESETS.classic,
    imageUrl: null,
    imageOpacity: DICE_IMAGE_OPACITY.default,
};

export const USER_DICE_IMAGES_BUCKET = 'user-dice-images';

export const USER_DICE_IMAGE_SIZE = 256;

export const MAX_USER_DICE_IMAGE_BYTES = 512 * 1024;

export const USER_DICE_IMAGE_FORMATS = {
    'image/webp': 'webp',
    'image/jpeg': 'jpg',
} as const;

export const USER_DICE_IMAGE_CONTENT_TYPES = [
    'image/webp',
    'image/jpeg',
] as const;

export type UserDiceImageContentType =
    (typeof USER_DICE_IMAGE_CONTENT_TYPES)[number];

export const USER_DICE_IMAGE_RATE = { limit: 10, windowSeconds: 600 } as const;
