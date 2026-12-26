import { keepForeign } from './foreign';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
    readCharacteristics,
} from './keys';
import {
    keepPrivateParts,
    preserveServerOwned,
    redactLedger,
    withoutPrivateParts,
} from './privacy';
import { characteristicReaders } from './readers';

import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import { ContentError } from '@/lib/utils/systems-kit/rules';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

const read = (value: unknown): Characteristics =>
    readCharacteristics({ characteristics: value });

/** An operation changed a part the DM edits on the sheet since the form was opened */
const openPartsMoved = (baseline: Characteristics, stored: Characteristics) =>
    characteristicReaders()
        .filter((r) => r.access === 'open')
        .some(({ key, input = (v) => v }) => {
            const sent = (c: Characteristics) => input(c[key]) ?? null;

            return !jsonEqual(sent(baseline), sent(stored));
        });

export const reconcileCharacteristics: NonNullable<
    RuleSystemDefinition['characteristics']['reconcile']
> = (storedRaw, incomingRaw, { isDM, baseline }) => {
    const stored = read(storedRaw);

    const incoming = read(incomingRaw);

    if (!isDM)
        return keepForeign(storedRaw, preserveServerOwned(stored, incoming));

    const moved =
        incoming.ledger.length !== stored.ledger.length ||
        incoming.ledger.at(-1)?.id !== stored.ledger.at(-1)?.id ||
        incoming.spentArchived !== stored.spentArchived;

    if (
        moved ||
        (baseline !== undefined && openPartsMoved(read(baseline), stored))
    )
        throw new ContentError(WFRP_ERRORS.CHARACTERISTICS_CHANGED, 409);

    return keepForeign(storedRaw, keepPrivateParts(stored, incoming));
};

export const redactCharacteristics: NonNullable<
    RuleSystemDefinition['characteristics']['redact']
> = (value, viewer) => redactLedger(value as Characteristics, viewer);

export const initialCharacteristics: NonNullable<
    RuleSystemDefinition['characteristics']['initial']
> = (value) => withoutPrivateParts(value);

export const isEmptyCharacteristics = (v: unknown) =>
    v == null ||
    (typeof v === 'object' && Object.keys(v).length === 0) ||
    jsonEqual(v, DEFAULT_CHARACTERISTICS);
