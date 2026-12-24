import { armorFactors, type HitFn, unitSpellDpr } from './hit-chance';
import type { HitModel } from './hit-model';
import type { UnitStats } from './stats';

export interface PartyPower {
    dpr: number;
    hp: number;
    heroCount: number;
    /** Average level of the heroes (allied units do not count). */
    heroLevel?: number;
    /** Weapon to-hit of the party, weighted by weapon DPR. */
    toHit?: number;
    ac?: number;
    /** Share of party DPR that comes from weapon attacks (rolled against AC). */
    weaponShare?: number;
    /** Weapon DPR share of party DPR by `kind:damageType`. */
    damageProfile?: Record<string, number>;
    /** Average save modifier by ability (members that report saves). */
    saves?: Partial<Record<string, number>>;
    /** Average spell resistance percent by damage type (members that report it). */
    spellResist?: Record<string, number>;
    hit: HitFn;
    refHit: number;
    refHitUnit: number;
}

export interface PartyMember {
    dpr: number;
    hp: number;
    level?: number;
    toHit?: number;
    ac?: number;
    weaponDpr?: number;
    damageKey?: string;
    saves?: Partial<Record<string, number>>;
    spellResist?: Record<string, number>;
}

export function unitMember(u: {
    dpr: number;
    hp: number;
    ac?: number;
    attackBonus?: number;
    damageKey?: string;
}): PartyMember {
    return {
        dpr: u.dpr,
        hp: u.hp,
        ac: u.ac,
        toHit: u.attackBonus,
        weaponDpr: u.attackBonus === undefined ? 0 : u.dpr,
        damageKey: u.damageKey,
    };
}

export function heroMember(s: {
    dpr: number;
    hp: number;
    level?: number;
    toHit: number;
    ac: number;
    weaponDpr: number;
    damageKey: string;
    saves?: Partial<Record<string, number>>;
    spellResist?: Record<string, number>;
}): PartyMember {
    return {
        dpr: s.dpr,
        hp: s.hp,
        toHit: s.toHit,
        ac: s.ac,
        weaponDpr: s.weaponDpr,
        damageKey: s.damageKey,
        ...(s.level !== undefined && { level: s.level }),
        ...(s.saves && { saves: s.saves }),
        ...(s.spellResist && { spellResist: s.spellResist }),
    };
}

function averageRecords(
    records: Array<{ values: Partial<Record<string, number>>; weight: number }>
): Record<string, number> | undefined {
    const total = records.reduce((a, r) => a + r.weight, 0);

    if (total === 0) return undefined;

    const sum: Record<string, number> = {};

    for (const { values, weight } of records)
        for (const [k, v] of Object.entries(values))
            sum[k] = (sum[k] ?? 0) + (v ?? 0) * weight;

    return Object.fromEntries(
        Object.entries(sum).map(([k, v]) => [k, v / total])
    );
}

export function buildPartyPower(
    members: Array<{ stats: PartyMember; quantity?: number; hero: boolean }>,
    model: Pick<HitModel, 'winChance' | 'refHit' | 'refHitUnit'>
): PartyPower {
    const party: PartyPower = {
        dpr: 0,
        hp: 0,
        heroCount: 0,
        hit: model.winChance,
        refHit: model.refHit,
        refHitUnit: model.refHitUnit ?? model.refHit,
    };

    let hitWeight = 0;

    let hitSum = 0;

    let acCount = 0;

    let acSum = 0;

    const heroLevels: number[] = [];

    const byKey: Record<string, number> = {};

    for (const { stats, quantity = 1, hero } of members) {
        party.dpr += stats.dpr * quantity;
        party.hp += stats.hp * quantity;

        if (hero) party.heroCount += 1;

        if (hero && stats.level !== undefined) heroLevels.push(stats.level);

        const weaponDpr = (stats.weaponDpr ?? stats.dpr) * quantity;

        if (stats.toHit !== undefined && weaponDpr > 0) {
            hitWeight += weaponDpr;
            hitSum += stats.toHit * weaponDpr;

            if (stats.damageKey)
                byKey[stats.damageKey] =
                    (byKey[stats.damageKey] ?? 0) + weaponDpr;
        }

        if (stats.ac !== undefined) {
            acCount += quantity;
            acSum += stats.ac * quantity;
        }
    }

    if (hitWeight > 0) {
        party.toHit = hitSum / hitWeight;
        party.weaponShare =
            party.dpr > 0 ? Math.min(1, hitWeight / party.dpr) : 1;

        if (Object.keys(byKey).length > 0 && party.dpr > 0)
            party.damageProfile = Object.fromEntries(
                Object.entries(byKey).map(([k, v]) => [
                    k,
                    Math.min(1, v / party.dpr),
                ])
            );
    }

    if (acCount > 0) party.ac = acSum / acCount;

    if (heroLevels.length > 0)
        party.heroLevel =
            heroLevels.reduce((a, l) => a + l, 0) / heroLevels.length;

    const saves = averageRecords(
        members.flatMap(({ stats, quantity = 1 }) =>
            stats.saves ? [{ values: stats.saves, weight: quantity }] : []
        )
    );

    if (saves) party.saves = saves;

    const spellResist = averageRecords(
        members.flatMap(({ stats, quantity = 1 }) =>
            stats.spellResist
                ? [{ values: stats.spellResist, weight: quantity }]
                : []
        )
    );

    if (spellResist && Object.keys(spellResist).length > 0)
        party.spellResist = spellResist;

    return party;
}

/** The unit as this party feels it: HP scaled by how much party damage lands (AC, resistances), DPR by how easily it hits the party. */
export function effectiveUnit(unit: UnitStats, party: PartyPower): UnitStats {
    const f = armorFactors(unit, party);

    const dpr = unit.spell ? unitSpellDpr(unit.spell, party) : unit.dpr * f.dpr;

    if (f.hp === 1 && dpr === unit.dpr) return unit;

    const hp = unit.hp * f.hp;

    return { ...unit, hp, dpr, kpi: dpr / hp };
}
