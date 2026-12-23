import { isRecord } from '@/lib/utils/common/is-record';
import {
    defineModuleExt,
    participantExt,
} from '@/lib/utils/rules/systems/module-ext';
import { D20_STATE } from '@/systems/d20/rules/public';

export interface MoraleParticipantState {
    cap: number;
}

export const MORALE_EXT = defineModuleExt<MoraleParticipantState>(
    D20_STATE,
    'morale',
    {
        parse: (raw) =>
            isRecord(raw) &&
            typeof raw.cap === 'number' &&
            Number.isFinite(raw.cap)
                ? { cap: raw.cap }
                : undefined,
    }
);

export const MORALE = participantExt(MORALE_EXT);
