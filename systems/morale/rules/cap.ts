import { MORALE, MORALE_EXT } from './participant-ext';

import { isRecord } from '@/lib/utils/common/is-record';
import type {
    LegacyShape,
    ParticipantPart,
    SlotRedactor,
} from '@/lib/utils/rules/systems/types';
import { D20_STATE } from '@/systems/d20/rules/public';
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

    return foreignSlot || MORALE.of(owner) || cap === undefined
        ? battleData
        : { ...battleData, ...MORALE.patch(owner, { cap }) };
};

export const legacyCapShape: LegacyShape = {
    id: 'moraleCap',
    upgrade: upgradeLegacyCap,
    present: ({ snapshot, slot }) =>
        isRecord(snapshot) &&
        legacyMoraleCap(snapshot) !== undefined &&
        (slot === undefined ||
            (D20_STATE.read(slot) !== undefined &&
                MORALE_EXT.read(slot) === undefined)),
};

/** The cap is public (only the morale value is hidden), so the client's `moraleCapOf` reads the real one */
export const redactMoraleSlot: SlotRedactor = (slot, _scope, full) => {
    const own = MORALE_EXT.read(full);

    return (own && MORALE_EXT.write(slot, own)) ?? slot;
};

export const moraleCapOf = (p: BattleParticipant): number =>
    MORALE.of(p)?.cap ?? legacyMoraleCap(p) ?? DEFAULT_CAP;

export const moraleCapPart: ParticipantPart<object> = (p, { rules }) =>
    MORALE.with(p, { cap: rules.morale.enabled ? rules.morale.cap : 0 });
