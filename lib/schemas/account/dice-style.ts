import { z } from 'zod';

import {
    DICE_IMAGE_OPACITY,
    USER_DICE_IMAGE_CONTENT_TYPES,
} from '@/lib/constants/media/dice-style';
import type { DiceStyle } from '@/types/media/dice-style';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);

export const diceStyleSchema: z.ZodType<DiceStyle> = z.object({
    preset: z
        .enum([
            'classic',
            'dragon-gold',
            'ice-crystal',
            'obsidian',
            'bone',
            'mithril',
            'ancient-bronze',
            'blood-ruby',
            'jade',
            'druid-oak',
            'arcane-nebula',
            'infernal',
        ])
        .nullable(),
    faces: z.object({
        '4': hex,
        '6': hex,
        '8': hex,
        '10': hex,
        '12': hex,
        '20': hex,
    }),
    ink: hex,
    material: z.enum([
        'plastic',
        'metal',
        'glass',
        'stone',
        'wood',
        'marble',
        'nebula',
    ]),
    imageUrl: z.string().url().nullable(),
    imageOpacity: z
        .number()
        .min(DICE_IMAGE_OPACITY.min)
        .max(DICE_IMAGE_OPACITY.max),
});

export const diceImageTicketSchema = z.object({
    contentType: z.enum(USER_DICE_IMAGE_CONTENT_TYPES),
});

export const diceImageCommitSchema = z.object({ url: z.string().url() });
