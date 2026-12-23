import { z } from 'zod';

import { readCorruption } from '../corruption/read';
import type { CorruptionState } from '../corruption/types';
import { readDowntime } from '../downtime/read';
import type { DowntimeState } from '../downtime/types';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    SKILL_ADVANCE_KEY_RE,
} from './constants';
import { LEDGER_MAX } from './keys';

import { boundedRecord } from '@/lib/utils/common/bounded-record';

export {
    type CareerState,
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

export const CareerStateSchema = z.object({
    careerId: z.string().min(1).max(64),
    tier: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    ticks: z
        .array(z.string().min(1).max(100))
        .max(LEDGER_MAX)
        .refine((t) => new Set(t).size === t.length),
});

export const CharacteristicsSchema = z.object({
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
    career: CareerStateSchema.optional(),
    downtime: z
        .custom<DowntimeState>((v) => readDowntime(v) !== undefined)
        .optional(),
    corruption: z
        .custom<CorruptionState>((v) => readCorruption(v) !== undefined)
        .optional(),
});

export const UnitCharacteristicsSchema = CharacteristicsSchema.omit({
    corruption: true,
});
