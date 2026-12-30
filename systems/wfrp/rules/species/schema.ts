import { z } from 'zod';

import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    SKILL_ADVANCE_KEY_RE,
} from '../characteristics/constants';
import type { SpeciesProfile } from './profile';

import { APPEARANCE_COLOURS } from '@/lib/utils/systems-kit/appearance';

const max = z.number().int().min(1).max(100);

const id = z.string().min(1).max(100);

const tableOk = <R extends { max: number }>(rows: R[]) =>
    rows.every((r, i) => i === 0 || r.max > rows[i - 1].max);

const endsAt100 = <R extends { max: number }>(rows: R[]) =>
    rows.length === 0 || rows[rows.length - 1].max === 100;

const rollTableOf = <S extends z.ZodType<{ max: number }>>(row: S) =>
    z
        .array(row)
        .max(100)
        .refine(tableOk, { message: 'creation.tableAscending' })
        .refine(endsAt100, { message: 'creation.tableEnd' })
        .default([]);

const featTable = rollTableOf(z.strictObject({ max, featId: id }));

const careerTable = rollTableOf(z.strictObject({ max, careerId: id }));

const mod = z.number().int().min(-20).max(20).optional();

const skillKey = z.string().regex(SKILL_ADVANCE_KEY_RE);

const skillPicks = z
    .strictObject({
        count: z.number().int().min(0).max(10),
        options: z.array(skillKey).max(40),
    })
    .refine((p) => p.count <= p.options.length, {
        message: 'creation.skillPicksCount',
    })
    .optional();

const appearanceRoll = z.strictObject({
    base: z.number().int().min(0).max(400),
    dice: z.number().int().min(0).max(10),
});

const appearanceColours = z.array(z.enum(APPEARANCE_COLOURS)).min(1).max(12);

const appearance = z.strictObject({
    age: appearanceRoll,
    heightCm: appearanceRoll,
    eyes: appearanceColours,
    hair: appearanceColours,
});

export const SpeciesProfileSchema = z.strictObject({
    mods: z
        .strictObject(
            Object.fromEntries(
                CHARACTERISTIC_KEYS.map((k) => [k, mod])
            ) as Record<CharacteristicKey, typeof mod>
        )
        .default({}),
    move: z.number().int().min(1).max(12).default(4),
    fate: z.number().int().min(0).max(9).default(0),
    fortune: z.number().int().min(0).max(9).optional(),
    extraWounds: z.number().int().min(0).max(3).default(0),
    talents: z.array(z.string().min(1).max(100)).max(20).default([]),
    talentChoices: z
        .array(z.array(z.string().min(1).max(100)).min(2).max(6))
        .max(5)
        .optional(),
    randomTalentCount: z.number().int().min(0).max(5).default(0),
    randomTalents: featTable,
    careerTable,
    skillPicks,
    languages: z.array(skillKey).max(10).optional(),
    appearance: appearance.optional(),
});

export function parseProfile(raw: unknown): SpeciesProfile {
    const stored = (raw ?? {}) as Record<string, unknown>;

    // a field that cannot be read costs itself only, never the whole profile
    const readable = Object.entries(SpeciesProfileSchema.shape).flatMap(
        ([key, field]) => {
            const parsed = field.safeParse(stored[key]);

            return parsed.success ? [[key, parsed.data]] : [];
        }
    );

    return SpeciesProfileSchema.parse(
        Object.fromEntries(readable)
    ) as SpeciesProfile;
}
