import {
    type Entry,
    type Power,
    scaleEntries,
    targetEnemyPower,
    type UnitScale,
    weakestPerTier,
} from './enemy-scale';
import {
    type BalanceHint,
    type BalanceVerdict,
    type ScaleFn,
    suggestHint,
    verdictOf,
} from './hint';
import { effectiveUnit, type PartyPower } from './party-power';
import type { UnitStats } from './stats';

export interface RosterEntry {
    unitId: string;
    quantity: number;
}

export interface FairScaling {
    verdict: BalanceVerdict;
    target: Power;
    base: Power;
    reached: Power;
    hpScale: number;
    dmgScale: number;
    units: Record<string, UnitScale>;
    fixed: Power;
    hint: BalanceHint | null;
}

function resolveEntries(
    roster: RosterEntry[],
    byId: Map<string, UnitStats>
): Entry[] {
    const merged = new Map<string, number>();

    for (const r of roster)
        if (r.quantity > 0)
            merged.set(r.unitId, (merged.get(r.unitId) ?? 0) + r.quantity);

    const out: Entry[] = [];

    for (const [id, quantity] of merged) {
        const unit = byId.get(id);

        if (unit) out.push({ unit, quantity });
    }

    return out;
}

const ZERO: Power = { hp: 0, dpr: 0 };

export function computeFairScaling(
    party: PartyPower,
    roster: RosterEntry[],
    rawLibrary: UnitStats[],
    rawHintPool: UnitStats[] = rawLibrary,
    fixed: Power = ZERO
): FairScaling {
    const target = targetEnemyPower(party);

    const felt = (list: UnitStats[]) =>
        list.map((u) => effectiveUnit(u, party));

    const library = felt(rawLibrary);

    const hintPool = rawHintPool === rawLibrary ? library : felt(rawHintPool);

    const byId = new Map(library.map((u) => [u.unitId, u]));

    const entries = resolveEntries(roster, byId);

    if (entries.length === 0 || party.dpr <= 0 || party.hp <= 0) {
        return {
            verdict: 'empty',
            target,
            base: { hp: 0, dpr: 0 },
            reached: { hp: 0, dpr: 0 },
            hpScale: 1,
            dmgScale: 1,
            units: {},
            fixed,
            hint: null,
        };
    }

    const weakest = weakestPerTier(library);

    const scalable: Power = {
        hp: Math.max(0, target.hp - fixed.hp),
        dpr: Math.max(0, target.dpr - fixed.dpr),
    };

    const scale: ScaleFn = (list) => {
        const r = scaleEntries(scalable, list, weakest);

        return {
            ...r,
            base: { hp: r.base.hp + fixed.hp, dpr: r.base.dpr + fixed.dpr },
            reached: {
                hp: r.reached.hp + fixed.hp,
                dpr: r.reached.dpr + fixed.dpr,
            },
        };
    };

    const { base, hpScale, dmgScale, units, reached } = scale(entries);

    const verdict = verdictOf(target, reached);

    const hint =
        verdict === 'weak' || verdict === 'excess'
            ? suggestHint(verdict, target, entries, hintPool, scale)
            : null;

    return {
        verdict,
        target,
        base,
        reached,
        hpScale,
        dmgScale,
        units,
        fixed,
        hint,
    };
}
