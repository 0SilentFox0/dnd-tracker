import { isRecord } from '@/lib/utils/common/is-record';
import {
    defineModuleExt,
    participantExt,
} from '@/lib/utils/rules/systems/module-ext';
import { D20_STATE } from '@/systems/d20/rules/public';
import type { BattleParticipant } from '@/types/battle';

export interface MoraleParticipantState {
    cap?: number;
    value?: number;
}

const finite = (raw: unknown): number | undefined =>
    typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined;

function parseMorale(raw: unknown): MoraleParticipantState | undefined {
    if (!isRecord(raw)) return undefined;

    const cap = finite(raw.cap);

    const value = finite(raw.value);

    return cap === undefined && value === undefined
        ? undefined
        : {
              ...(cap !== undefined && { cap }),
              ...(value !== undefined && { value }),
          };
}

export const MORALE_EXT = defineModuleExt<MoraleParticipantState>(
    D20_STATE,
    'morale',
    { parse: parseMorale }
);

export const MORALE = participantExt(MORALE_EXT);

/** The participant's own morale, before timed effects and flags */
export const moraleOf = (p: BattleParticipant): number =>
    MORALE.of(p)?.value ?? 0;
