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
            '4': '#d4a24a',
            '6': '#cc9a44',
            '8': '#c4923e',
            '10': '#bc8a38',
            '12': '#b48332',
            '20': '#ac7c2c',
        },
        ink: '#1a0f04',
        material: 'metal',
    },
    'ice-crystal': {
        faces: {
            '4': '#9fd0f0',
            '6': '#94c8ec',
            '8': '#89c0e6',
            '10': '#7eb8e0',
            '12': '#74b0da',
            '20': '#6aa8d4',
        },
        ink: '#0b2540',
        material: 'glass',
    },
    obsidian: {
        faces: {
            '4': '#1c1626',
            '6': '#231a30',
            '8': '#2a1f3a',
            '10': '#2f2242',
            '12': '#352649',
            '20': '#3a2450',
        },
        ink: '#e8c46a',
        material: 'stone',
    },
    bone: {
        faces: {
            '4': '#e8dcc4',
            '6': '#e2d5bb',
            '8': '#dcceb3',
            '10': '#d5c7ab',
            '12': '#d0c0a3',
            '20': '#cbb894',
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
