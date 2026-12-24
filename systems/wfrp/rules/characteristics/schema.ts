import { z } from 'zod';

import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    SKILL_ADVANCE_KEY_RE,
} from './constants';
import { type Characteristics, LEDGER_MAX } from './keys';
import { characteristicReaders } from './readers';

import { boundedRecord } from '@/lib/utils/common/bounded-record';

export {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
    LEDGER_MAX,
    type LedgerEntry,
    readCharacteristics,
    SKILL_ADVANCE_KEY_RE,
    SKILL_KEY_RE,
    SPEC_RE,
} from './keys';

// above the 245 talents of the grim-d100 template
const RECORD_MAX = 300;

const perKey = (min: number, max: number, fill: number) =>
    z
        .partialRecord(
            z.enum(CHARACTERISTIC_KEYS),
            z.number().int().min(min).max(max)
        )
        .default({})
        .transform(
            (partial) =>
                ({
                    ...Object.fromEntries(
                        CHARACTERISTIC_KEYS.map((k) => [k, fill])
                    ),
                    ...partial,
                }) as Record<CharacteristicKey, number>
        );

const LedgerEntrySchema = z.object({
    id: z.string().min(1).max(64),
    at: z.string().min(1).max(40),
    kind: z.enum(['characteristic', 'skill', 'talent', 'spell']),
    key: z.string().min(1).max(80),
    from: z.number().int().min(0).max(1e6),
    to: z.number().int().min(0).max(1e6),
    cost: z.number().int().min(0).max(1e9),
    tick: z.string().min(1).max(100).optional(),
    discount: z.number().int().min(1).max(1e6).optional(),
});

const BASE_SHAPE = {
    base: perKey(1, 100, 30),
    advances: perKey(0, 100, 0),
    move: z.number().int().min(1).max(12).default(4),
    skillAdvances: boundedRecord(
        z.number().int().min(0).max(100),
        RECORD_MAX,
        z.string().regex(SKILL_ADVANCE_KEY_RE)
    ).default({}),
    fate: z.number().int().min(0).max(9).default(0),
    fortune: z.number().int().min(0).max(9).optional(),
    extraWounds: z.number().int().min(0).max(3).default(0),
    talents: boundedRecord(
        z.number().int().min(1).max(20),
        RECORD_MAX,
        z.string().min(1).max(64)
    ).default({}),
    talentStats: z
        .object({
            charMods: z
                .partialRecord(
                    z.enum(CHARACTERISTIC_KEYS),
                    z.number().int().min(-100).max(100)
                )
                .optional(),
            fortune: z.number().int().min(0).max(9).optional(),
        })
        .optional(),
    ledger: z.array(LedgerEntrySchema).max(LEDGER_MAX).default([]),
    spentArchived: z.number().int().min(0).max(1e9).default(0),
};

const columnSchema = (forUnit: boolean) =>
    z
        .looseObject(BASE_SHAPE)
        .transform((value, ctx): Characteristics => {
            const parts: Record<string, unknown> = {};

            for (const reader of characteristicReaders()) {
                const raw = value[reader.key];

                if (raw === undefined || (forUnit && reader.heroOnly)) continue;

                const state = (reader.input ?? reader.read)(raw);

                if (state === undefined)
                    ctx.addIssue({ code: 'custom', path: [reader.key] });
                else parts[reader.key] = state;
            }

            const base = Object.fromEntries(
                Object.entries(value).filter(([key]) =>
                    Object.hasOwn(BASE_SHAPE, key)
                )
            );

            return { ...base, ...parts } as Characteristics;
        });

export const CharacteristicsSchema = columnSchema(false);

export const UnitCharacteristicsSchema = columnSchema(true);
