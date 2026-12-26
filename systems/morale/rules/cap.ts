import { MORALE, MORALE_EXT } from './participant-ext';

import { clamp } from '@/lib/utils/common/clamp';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { slotWithColumns } from '@/lib/utils/rules/systems/columns/participant-columns';
import {
    readStoredColumn,
    STORED_COLUMN,
} from '@/lib/utils/rules/systems/columns/stored-columns';
import type {
    LegacyShape,
    ParticipantPart,
    SlotRedactor,
    TurnStateReset,
} from '@/lib/utils/rules/systems/types';
import { D20_STATE } from '@/systems/d20/rules/public';
import type { BattleParticipant } from '@/types/battle';

const DEFAULT_CAP = 3;

const numberAt = (section: unknown): number | undefined =>
    isRecord(section) && typeof section.moraleCap === 'number'
        ? section.moraleCap
        : undefined;

/** Pre-ext snapshots carry the cap in `combatStats` or (older) `abilities`; remove once active-battles-report shows the moraleCap legacy shape = 0 on prod */
const legacyMoraleCap = (parts: {
    combatStats?: unknown;
    abilities?: unknown;
}): number | undefined =>
    numberAt(parts.combatStats) ?? numberAt(parts.abilities);

export const upgradeLegacyCap: NonNullable<LegacyShape['upgrade']> = (
    battleData,
    snapshot
) => {
    const owner = { battleData } as BattleParticipant;

    const foreignSlot =
        battleData.system !== undefined &&
        D20_STATE.read(battleData.system) === undefined;

    const cap = isRecord(snapshot) ? legacyMoraleCap(snapshot) : undefined;

    const own = MORALE.of(owner);

    return foreignSlot || own?.cap !== undefined || cap === undefined
        ? battleData
        : { ...battleData, ...MORALE.patch(owner, { ...own, cap }) };
};

export const legacyCapShape: LegacyShape = {
    id: 'moraleCap',
    upgrade: upgradeLegacyCap,
    present: ({ snapshot, slot }) =>
        isRecord(snapshot) &&
        legacyMoraleCap(snapshot) !== undefined &&
        (slot === undefined ||
            (D20_STATE.read(slot) !== undefined &&
                MORALE_EXT.read(slot)?.cap === undefined)),
};

/** The column says what the slot entry does not, so a load still has to settle them; the column can be dropped at 0 */
export const moraleColumnShape: LegacyShape = {
    id: 'morale-column',
    present: ({ slot, columns: { morale } }) =>
        typeof morale === 'number' && slotWithColumns(slot, { morale }) !== slot,
};

/** The cap is public, so the client's `moraleCapOf` reads the real one; the value stays on the server */
export const redactMoraleSlot: SlotRedactor = (slot, _scope, full) => {
    const cap = MORALE_EXT.read(full)?.cap;

    return (cap !== undefined && MORALE_EXT.write(slot, { cap })) || slot;
};

export const moraleCapOf = (p: BattleParticipant): number =>
    MORALE.of(p)?.cap ?? legacyMoraleCap(p) ?? DEFAULT_CAP;

export const clampMorale = (v: number, cap: number) => clamp(v, -cap, cap);

export const withMorale = (
    p: BattleParticipant,
    value: number
): BattleParticipant => MORALE.with(p, { cap: moraleCapOf(p), value });

export const moralePart: ParticipantPart<{ characteristics?: unknown }> = (
    p,
    { row, rules }
) =>
    MORALE.with(p, {
        cap: rules.morale.enabled ? rules.morale.cap : 0,
        value:
            readStoredColumn(rules, row, STORED_COLUMN.morale, 'number') ?? 0,
    });

/** A row from before the slot entry comes in with the column's value alone; its first turn stores the cap too */
export const moraleResetState: TurnStateReset = (p) => {
    const own = MORALE.of(p);

    return own?.value !== undefined && own.cap === undefined
        ? withMorale(p, own.value)
        : p;
};
