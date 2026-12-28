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
import { paceFactors } from './pace-apply';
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

/**
 * The scaling is counted per one action of a side, over the enemy units alone. A side that
 * acts more often gets more enemy HP and weaker enemy hits, and every bound moves with it.
 */
function inTurns(
    scaling: Omit<FairScaling, 'fixed'>,
    { heroes, units }: { heroes: number; units: number },
    fixed: Power
): FairScaling {
    const { target, base, reached } = scaling;

    const npc = { hp: fixed.hp, dpr: fixed.dpr * heroes };

    const inTotal = (power: Power): Power => ({
        hp: power.hp + npc.hp,
        dpr: power.dpr + npc.dpr,
    });

    const empty = scaling.verdict === 'empty';

    return {
        ...scaling,
        target: { hp: target.hp * heroes, dpr: target.dpr },
        base: empty
            ? base
            : inTotal({ hp: base.hp, dpr: base.dpr * units }),
        reached: empty
            ? reached
            : inTotal({ hp: reached.hp * heroes, dpr: reached.dpr }),
        hpScale: empty ? 1 : scaling.hpScale * heroes,
        dmgScale: empty ? 1 : scaling.dmgScale / units,
        units: Object.fromEntries(
            Object.entries(scaling.units).map(([id, s]) => [
                id,
                { hpMult: s.hpMult * heroes, dmgMult: s.dmgMult / units },
            ])
        ),
        fixed: npc,
    };
}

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

    const pace = paceFactors(party);

    if (entries.length === 0 || party.dpr <= 0 || party.hp <= 0) {
        return inTurns(
            {
                verdict: 'empty',
                target,
                base: ZERO,
                reached: ZERO,
                hpScale: 1,
                dmgScale: 1,
                units: {},
                hint: null,
            },
            pace,
            fixed
        );
    }

    const weakest = weakestPerTier(library);

    // the enemy heroes' share of the target, in the same per-action terms
    const npc: Power = {
        hp: fixed.hp / pace.heroes,
        dpr: fixed.dpr * pace.heroes,
    };

    const scalable: Power = {
        hp: Math.max(0, target.hp - npc.hp),
        dpr: Math.max(0, target.dpr - npc.dpr),
    };

    const withNpc = (power: Power): Power => ({
        hp: power.hp + npc.hp,
        dpr: power.dpr + npc.dpr,
    });

    const scale: ScaleFn = (list) => {
        const r = scaleEntries(scalable, list, weakest);

        return { ...r, reached: withNpc(r.reached) };
    };

    const { base, hpScale, dmgScale, units, reached } = scaleEntries(
        scalable,
        entries,
        weakest
    );

    const verdict = verdictOf(target, withNpc(reached));

    const hint =
        verdict === 'weak' || verdict === 'excess'
            ? suggestHint(verdict, target, entries, hintPool, scale)
            : null;

    return inTurns(
        { verdict, target, base, reached, hpScale, dmgScale, units, hint },
        pace,
        fixed
    );
}
