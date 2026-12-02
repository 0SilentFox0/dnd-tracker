import './participant-ext';
import { isRecord } from '@/lib/utils/common/is-record';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    LegacyShape,
    ParticipantPart,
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
