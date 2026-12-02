import './participant-ext';
import { isRecord } from '@/lib/utils/common/is-record';
import type {
    LegacyShape,
    ParticipantPart,
    StateUpgrade,
} from '@/lib/utils/rules/systems/types';
import { d20State, d20StateData } from '@/systems/d20/rules/public';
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

export const legacyCapShape: LegacyShape = {
    id: 'moraleCap',
    present: ({ snapshot, slot }) =>
        isRecord(snapshot) &&
        legacyMoraleCap(snapshot) !== undefined &&
        !(
            isRecord(slot?.data) &&
            isRecord(slot.data.ext) &&
            'morale' in slot.data.ext
        ),
};

export const moraleCapOf = (p: BattleParticipant): number =>
    d20State(p).morale?.cap ?? legacyMoraleCap(p) ?? DEFAULT_CAP;

export const upgradeMoraleState: StateUpgrade = (battleData, legacy) => {
    const owner = { battleData } as BattleParticipant;

    if (d20State(owner).morale) return battleData;

    const cap = legacy && legacyMoraleCap(legacy);

    return cap === undefined
        ? battleData
        : { ...battleData, ...d20StateData(owner, { morale: { cap } }) };
};

export const moraleCapPart: ParticipantPart<object> = (p, { rules }) => ({
    ...p,
    battleData: {
        ...p.battleData,
        ...d20StateData(p, {
            morale: { cap: rules.morale.enabled ? rules.morale.cap : 0 },
        }),
    },
});
