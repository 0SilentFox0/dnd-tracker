import { LOCATIONS } from '../combat/constants';
import {
    AP_MAX_PER_LAYER,
    ARMOUR_KINDS,
    ARMOUR_PENALTY_MAX,
    GEAR_CATEGORIES,
    QUALITY_VALUE_MAX,
    WEAPON_GROUPS,
    WEAPON_REACHES,
} from './constants';
import {
    QUALITY_REGISTRY,
    type QualityKey,
    type QualityRef,
} from './qualities';
import type { WfrpItemStats } from './stats';

import { isRecord } from '@/lib/utils/common/records/is-record';
import { WFRP_CONDITION_KEYS } from '@/systems/wfrp/constants/conditions';

// Zod-free read-path twin of WfrpItemStatsSchema (the registry graph must stay Zod-free); guard.test keeps them in agreement.
type Rec = Record<string, unknown>;

const onlyKeys = (r: Rec, keys: string[]) =>
    Object.keys(r).every((k) => keys.includes(k));

const num = (v: unknown, min: number, max: number, int = false): v is number =>
    typeof v === 'number' &&
    Number.isFinite(v) &&
    v >= min &&
    v <= max &&
    (!int || Number.isInteger(v));

const oneOf = <T extends string>(v: unknown, list: readonly T[]): v is T =>
    typeof v === 'string' && (list as readonly string[]).includes(v);

export function qualityList(v: unknown): QualityRef[] | null {
    if (!Array.isArray(v) || v.length > 20) return null;

    const out: QualityRef[] = [];

    for (const r of v) {
        if (
            !isRecord(r) ||
            !onlyKeys(r, [
                'key',
                'value',
                'condition',
                'location',
                'strength',
            ]) ||
            typeof r.key !== 'string' ||
            !Object.hasOwn(QUALITY_REGISTRY, r.key)
        )
            return null;

        const key = r.key as QualityKey;

        if (QUALITY_REGISTRY[key].hasValue !== (r.value !== undefined))
            return null;

        if (r.value !== undefined && !num(r.value, 1, QUALITY_VALUE_MAX, true))
            return null;

        if (r.condition !== undefined && key !== 'inflict') return null;

        if (
            r.location !== undefined &&
            (key !== 'inflict' || !oneOf(r.location, LOCATIONS))
        )
            return null;

        if (
            r.condition !== undefined &&
            !oneOf(r.condition, WFRP_CONDITION_KEYS)
        )
            return null;

        if (
            r.strength !== undefined &&
            (key !== 'inflict' ||
                r.condition !== 'entangled' ||
                (r.strength !== 'wielder' && !num(r.strength, 1, 100, true)))
        )
            return null;

        out.push({
            key,
            ...(r.value !== undefined && { value: r.value as number }),
            ...(r.condition !== undefined && { condition: r.condition }),
            ...(r.location !== undefined && { location: r.location }),
            ...(r.strength !== undefined && {
                strength: r.strength as number | 'wielder',
            }),
        });
    }

    return out;
}

function penaltyList(raw: unknown): { skill: string; sl: number }[] | null {
    if (raw === undefined) return [];

    if (!Array.isArray(raw) || raw.length > 8) return null;

    const out: { skill: string; sl: number }[] = [];

    for (const r of raw) {
        if (
            !isRecord(r) ||
            !onlyKeys(r, ['skill', 'sl']) ||
            typeof r.skill !== 'string' ||
            r.skill.length < 1 ||
            r.skill.length > 40 ||
            !num(r.sl, 1, ARMOUR_PENALTY_MAX, true)
        )
            return null;

        out.push({ skill: r.skill, sl: r.sl as number });
    }

    return out;
}

const common = (r: Rec) => num(r.weight, 0, 1000) && num(r.price, 0, 1_000_000);

const readGear = (
    raw: Rec,
    qualities: QualityRef[],
    weightPrice: { weight: number; price: number }
): WfrpItemStats | null => {
    if (!onlyKeys(raw, ['type', 'category', 'weight', 'price', 'qualities']))
        return null;

    if (raw.category === undefined)
        return { type: 'gear', ...weightPrice, qualities };

    return oneOf(raw.category, GEAR_CATEGORIES)
        ? {
              type: 'gear',
              category: raw.category,
              ...weightPrice,
              qualities,
          }
        : null;
};

const readArmour = (
    raw: Rec,
    qualities: QualityRef[],
    weightPrice: { weight: number; price: number }
): WfrpItemStats | null => {
    const loc = raw.locations;

    if (
        !onlyKeys(raw, [
            'type',
            'locations',
            'kind',
            'qualities',
            'penalty',
            'weight',
            'price',
        ]) ||
        !oneOf(raw.kind, ARMOUR_KINDS) ||
        !isRecord(loc) ||
        !onlyKeys(loc, [...LOCATIONS]) ||
        !LOCATIONS.every((l) => num(loc[l], 0, AP_MAX_PER_LAYER, true))
    )
        return null;

    const penalty = penaltyList(raw.penalty);

    if (!penalty) return null;

    return {
        type: 'armour',
        locations: {
            head: loc.head as number,
            arm: loc.arm as number,
            body: loc.body as number,
            leg: loc.leg as number,
        },
        kind: raw.kind,
        qualities,
        ...(penalty.length > 0 && { penalty }),
        ...weightPrice,
    };
};

const readWeapon = (
    raw: Rec,
    qualities: QualityRef[],
    weightPrice: { weight: number; price: number }
): WfrpItemStats | null => {
    const dmg = raw.damage;

    const flaws = qualityList(raw.flaws);

    if (
        !onlyKeys(raw, [
            'type',
            'group',
            'reach',
            'range',
            'rangeSb',
            'damage',
            'qualities',
            'flaws',
            'twoHanded',
            'bladed',
            'ammoCapacity',
            'weight',
            'price',
        ]) ||
        !flaws ||
        !oneOf(raw.group, WEAPON_GROUPS)
    )
        return null;

    if (
        !isRecord(dmg) ||
        !onlyKeys(dmg, ['addSb', 'flat']) ||
        typeof dmg.addSb !== 'boolean' ||
        !num(dmg.flat, -100, 100, true) ||
        typeof raw.twoHanded !== 'boolean' ||
        (raw.bladed !== undefined && typeof raw.bladed !== 'boolean')
    )
        return null;

    if ((raw.reach === undefined) === (raw.range === undefined)) return null;

    if (raw.reach !== undefined && !oneOf(raw.reach, WEAPON_REACHES))
        return null;

    if (raw.range !== undefined && !num(raw.range, 1, 100_000, true))
        return null;

    if (
        raw.rangeSb !== undefined &&
        (raw.range === undefined || !num(raw.rangeSb, 1, 10, true))
    )
        return null;

    if (raw.ammoCapacity !== undefined && !num(raw.ammoCapacity, 1, 1000, true))
        return null;

    return {
        type: 'weapon',
        group: raw.group,
        ...(raw.reach !== undefined && {
            reach: raw.reach as (typeof WEAPON_REACHES)[number],
        }),
        ...(raw.range !== undefined && { range: raw.range as number }),
        ...(raw.rangeSb !== undefined && { rangeSb: raw.rangeSb as number }),
        damage: { addSb: dmg.addSb, flat: dmg.flat },
        qualities,
        flaws,
        twoHanded: raw.twoHanded,
        ...(raw.bladed === true && { bladed: true }),
        ...(raw.ammoCapacity !== undefined && {
            ammoCapacity: raw.ammoCapacity as number,
        }),
        ...weightPrice,
    };
};

export function readStats(raw: unknown): WfrpItemStats | null {
    if (!isRecord(raw)) return null;

    const qualities = qualityList(raw.qualities);

    if (!qualities || !common(raw)) return null;

    const weightPrice = {
        weight: raw.weight as number,
        price: raw.price as number,
    };

    if (raw.type === 'gear') return readGear(raw, qualities, weightPrice);

    if (raw.type === 'armour') return readArmour(raw, qualities, weightPrice);

    if (raw.type === 'weapon') return readWeapon(raw, qualities, weightPrice);

    return null;
}
