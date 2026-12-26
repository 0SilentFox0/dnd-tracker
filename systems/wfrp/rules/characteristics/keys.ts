import { isRecord } from '@/lib/utils/common/records/is-record';
import { isInt } from '@/systems/wfrp/rules/guards';

export {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    SKILL_ADVANCE_KEY_RE,
    SKILL_KEY_RE,
    SPEC_RE,
} from './constants';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    SKILL_ADVANCE_KEY_RE,
} from './constants';
import type { CharacteristicParts } from './parts';
import { readParts } from './readers';

export type LedgerEntry = {
    id: string;
    at: string;
    kind: 'characteristic' | 'skill' | 'talent' | 'spell';
    key: string;
    from: number;
    to: number;
    cost: number;
    tick?: string;
    discount?: number;
};

export const LEDGER_MAX = 200;

export type TalentStats = {
    charMods?: Partial<Record<CharacteristicKey, number>>;
    fortune?: number;
};

export type BaseCharacteristics = {
    base: Record<CharacteristicKey, number>;
    advances: Record<CharacteristicKey, number>;
    move: number;
    skillAdvances: Record<string, number>;
    fate: number;
    /** Fortune maximum where it differs from Fate (canon5e); absent = `fate` */
    fortune?: number;
    extraWounds: number;
    talents: Record<string, number>;
    /** Cache folded from passive `modifyStat wfrpX flat` talents, kept in sync by `withTalentStats` */
    talentStats?: TalentStats;
    ledger: LedgerEntry[];
    spentArchived: number;
};

// mapped, because an interface has no index signature and would not fit `SystemData`
type Parts = { [K in keyof CharacteristicParts]: CharacteristicParts[K] };

/** The column: what the base owns plus the state of the groups */
export type Characteristics = BaseCharacteristics & Parts;

const fill = (value: number) =>
    Object.fromEntries(CHARACTERISTIC_KEYS.map((k) => [k, value])) as Record<
        CharacteristicKey,
        number
    >;

export const fortuneMax = (
    c: Pick<Characteristics, 'fate' | 'fortune' | 'talentStats'>
) => (c.fortune ?? c.fate) + (c.talentStats?.fortune ?? 0);

export const DEFAULT_CHARACTERISTICS: Characteristics = {
    base: fill(30),
    advances: fill(0),
    move: 4,
    skillAdvances: {},
    fate: 0,
    extraWounds: 0,
    talents: {},
    ledger: [],
    spentArchived: 0,
};

// Hand-written mirror of CharacteristicsSchema (schema.ts) so client bundles avoid zod.
function readPerKey(
    raw: unknown,
    min: number,
    max: number,
    base: number,
    fallback: Record<CharacteristicKey, number>
) {
    if (raw === undefined) return fill(base);

    if (!isRecord(raw)) return fallback;

    const keys = Object.keys(raw);

    const valid = keys.every(
        (k) =>
            (CHARACTERISTIC_KEYS as readonly string[]).includes(k) &&
            isInt(raw[k], min, max)
    );

    return valid
        ? {
              ...fill(base),
              ...(raw as Partial<Record<CharacteristicKey, number>>),
          }
        : fallback;
}

function readSkillAdvances(raw: unknown) {
    if (raw === undefined) return {};

    if (!isRecord(raw)) return DEFAULT_CHARACTERISTICS.skillAdvances;

    const valid = Object.entries(raw).every(
        ([k, v]) => SKILL_ADVANCE_KEY_RE.test(k) && isInt(v, 0, 100)
    );

    return valid
        ? { ...(raw as Record<string, number>) }
        : DEFAULT_CHARACTERISTICS.skillAdvances;
}

function readTalentStats(raw: unknown): TalentStats | undefined {
    if (!isRecord(raw)) return undefined;

    const mods = isRecord(raw.charMods)
        ? Object.fromEntries(
              Object.entries(raw.charMods).filter(
                  ([k, v]) =>
                      (CHARACTERISTIC_KEYS as readonly string[]).includes(k) &&
                      isInt(v, -100, 100)
              )
          )
        : {};

    const fortune = isInt(raw.fortune, 0, 9) ? (raw.fortune as number) : 0;

    return Object.keys(mods).length || fortune
        ? {
              ...(Object.keys(mods).length && {
                  charMods: mods as TalentStats['charMods'],
              }),
              ...(fortune && { fortune }),
          }
        : undefined;
}

function readTalents(raw: unknown) {
    if (raw === undefined) return {};

    if (!isRecord(raw)) return DEFAULT_CHARACTERISTICS.talents;

    const valid = Object.entries(raw).every(
        ([k, v]) => k.length > 0 && isInt(v, 1, 20)
    );

    return valid
        ? { ...(raw as Record<string, number>) }
        : DEFAULT_CHARACTERISTICS.talents;
}

const LEDGER_KINDS: readonly unknown[] = [
    'characteristic',
    'skill',
    'talent',
    'spell',
];

const isLedgerEntry = (v: unknown): v is LedgerEntry =>
    isRecord(v) &&
    typeof v.id === 'string' &&
    typeof v.at === 'string' &&
    LEDGER_KINDS.includes(v.kind) &&
    typeof v.key === 'string' &&
    isInt(v.from, 0, 1e6) &&
    isInt(v.to, 0, 1e6) &&
    isInt(v.cost, 0, 1e9) &&
    (v.tick === undefined ||
        (typeof v.tick === 'string' &&
            v.tick.length >= 1 &&
            v.tick.length <= 100)) &&
    (v.discount === undefined || isInt(v.discount, 1, 1e6));

function readLedger(raw: unknown): LedgerEntry[] {
    if (
        !Array.isArray(raw) ||
        raw.length > LEDGER_MAX ||
        !raw.every(isLedgerEntry)
    )
        return DEFAULT_CHARACTERISTICS.ledger;

    return raw.map((e) => ({
        id: e.id,
        at: e.at,
        kind: e.kind,
        key: e.key,
        from: e.from,
        to: e.to,
        cost: e.cost,
        ...(e.tick === undefined ? {} : { tick: e.tick }),
        ...(e.discount === undefined ? {} : { discount: e.discount }),
    }));
}

export function readCharacteristics(row: {
    characteristics?: unknown;
}): Characteristics {
    const raw = row.characteristics ?? {};

    if (!isRecord(raw)) return DEFAULT_CHARACTERISTICS;

    const num = (
        key: 'move' | 'fate' | 'extraWounds',
        min: number,
        max: number
    ) =>
        raw[key] === undefined || !isInt(raw[key], min, max)
            ? DEFAULT_CHARACTERISTICS[key]
            : (raw[key] as number);

    const talentStats = readTalentStats(raw.talentStats);

    return {
        base: readPerKey(raw.base, 1, 100, 30, DEFAULT_CHARACTERISTICS.base),
        advances: readPerKey(
            raw.advances,
            0,
            100,
            0,
            DEFAULT_CHARACTERISTICS.advances
        ),
        move: num('move', 1, 12),
        skillAdvances: readSkillAdvances(raw.skillAdvances),
        fate: num('fate', 0, 9),
        ...(isInt(raw.fortune, 0, 9) && { fortune: raw.fortune as number }),
        extraWounds: num('extraWounds', 0, 3),
        talents: readTalents(raw.talents),
        ...(talentStats ? { talentStats } : {}),
        ledger: readLedger(raw.ledger),
        spentArchived:
            raw.spentArchived === undefined || !isInt(raw.spentArchived, 0, 1e9)
                ? 0
                : raw.spentArchived,
        ...readParts(raw),
    };
}
