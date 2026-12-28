import type { PartyPower } from './party-power';
import type { UnitStats } from './stats';

/** Client-safe: applies the pace the server counted (`pace.ts`) */
export const paceFactors = (party: Pick<PartyPower, 'pace'>) =>
    party.pace ?? { heroes: 1, units: 1 };

export const heroDpr = (party: Pick<PartyPower, 'dpr' | 'pace'>) =>
    party.dpr * paceFactors(party).heroes;

/** Under `extraAttacks: 'once'` only the first attack of a turn brings the multiattack */
export function strikesShare(
    strikes: number | undefined,
    pace: PartyPower['pace']
): number {
    const n = pace?.once;

    return strikes && n ? (strikes + n - 1) / (strikes * n) : 1;
}

export const pacedUnitDpr = (unit: UnitStats, party: Pick<PartyPower, 'pace'>) =>
    unit.dpr * strikesShare(unit.strikes, party.pace);
