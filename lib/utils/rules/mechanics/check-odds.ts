import type { MechanicOdds } from './mechanic-preview';

const KEYS = [
    ['criticalSuccess', 'checkCriticalSuccess'],
    ['success', 'checkSuccess'],
    ['failure', 'checkFailure'],
    ['criticalFailure', 'checkCriticalFailure'],
] as const;

/** The shares of the check outcomes worth a line, with their `rulesBuilder.checkOdds.*` keys */
export const checkOddsOf = ({ check }: MechanicOdds) =>
    KEYS.flatMap(([branch, key]) =>
        check?.[branch] ? [{ key, share: check[branch] }] : []
    );
