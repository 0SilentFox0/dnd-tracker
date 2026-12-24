import { withoutForeign } from './foreign';
import type { Characteristics } from './keys';
import { omitParts, partKeys, pickParts } from './readers';

export type LedgerViewer = { isDM: boolean; isOwner: boolean };

const privateKeys = () => partKeys((r) => r.access === 'private');

export const withoutPrivateParts = <T extends object>(characteristics: T) =>
    omitParts(characteristics, privateKeys());

export function redactLedger(
    characteristics: Characteristics,
    viewer: LedgerViewer
): Characteristics {
    if (viewer.isDM || viewer.isOwner) return characteristics;

    const rest = withoutPrivateParts(withoutForeign(characteristics));

    return 'ledger' in rest ? { ...rest, ledger: [] } : rest;
}

/** Fields only the operations of a group (or the DM) may change. */
export function preserveServerOwned(
    existing: Characteristics,
    incoming: Characteristics
): Characteristics {
    const parts = partKeys();

    return {
        ...omitParts(incoming, parts),
        talents: existing.talents,
        ...(existing.talentStats ? { talentStats: existing.talentStats } : {}),
        ledger: existing.ledger,
        advances: existing.advances,
        skillAdvances: existing.skillAdvances,
        spentArchived: existing.spentArchived,
        ...pickParts(existing, parts),
    };
}

export const keepPrivateParts = (
    stored: Characteristics,
    incoming: Characteristics
): Characteristics => ({
    ...withoutPrivateParts(incoming),
    ...pickParts(stored, privateKeys()),
});
