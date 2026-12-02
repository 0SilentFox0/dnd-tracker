import './participant-ext';
import { isRecord } from '@/lib/utils/common/is-record';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    LegacyShape,
    ParticipantPart,
    SlotRedactor,
} from '@/lib/utils/rules/systems/types';
import { D20_STATE, d20State, d20StateData } from '@/systems/d20/rules/public';
import type { BattleParticipant } from '@/types/battle';

const DEFAULT_CAP = 3;

const numberAt = (section: unknown): number | undefined =>
    isRecord(section) && typeof section.moraleCap === 'number'
        ? section.moraleCap
        : undefined;

/** Pre-ext snapshots carry the cap in `combatStats` or (older) `abilities`; remove once active-battles-report shows the moraleCap legacy shape = 0 on prod */
export const legacyMoraleCap = (parts: {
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

    return foreignSlot || d20State(owner).morale || cap === undefined
        ? battleData
        : { ...battleData, ...d20StateData(owner, { morale: { cap } }) };
};

const hasMoraleExt = (slot: SystemSlot): boolean =>
    isRecord(slot.data) && isRecord(slot.data.ext) && 'morale' in slot.data.ext;

export const legacyCapShape: LegacyShape = {
    id: 'moraleCap',
    upgrade: upgradeLegacyCap,
    present: ({ snapshot, slot }) =>
        isRecord(snapshot) &&
        legacyMoraleCap(snapshot) !== undefined &&
        (slot === undefined ||
            (D20_STATE.read(slot) !== undefined && !hasMoraleExt(slot))),
};

/** The cap is public (only the morale value is hidden), so the client's `moraleCapOf` reads the real one */
export const redactMoraleSlot: SlotRedactor = (slot, _scope, full) => {
    const cap =
        isRecord(full?.data) && isRecord(full.data.ext)
            ? full.data.ext.morale
            : undefined;

    return slot.key === D20_STATE.key &&
        isRecord(slot.data) &&
        isRecord(cap) &&
        typeof cap.cap === 'number'
        ? { ...slot, data: { ...slot.data, ext: { morale: { cap: cap.cap } } } }
        : slot;
};

export const moraleCapOf = (p: BattleParticipant): number =>
    d20State(p).morale?.cap ?? legacyMoraleCap(p) ?? DEFAULT_CAP;

export const moraleCapPart: ParticipantPart<object> = (p, { rules }) => ({
    ...p,
    battleData: {
        ...p.battleData,
        ...d20StateData(p, {
            morale: { cap: rules.morale.enabled ? rules.morale.cap : 0 },
        }),
    },
});
