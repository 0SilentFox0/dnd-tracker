import { isRecord } from '@/lib/utils/common/is-record';
import { registerD20Ext } from '@/systems/d20/rules/public';

export interface MoraleParticipantState {
    cap: number;
}

declare module '@/systems/d20/rules/public' {
    interface D20ParticipantState {
        morale?: MoraleParticipantState;
    }
}

registerD20Ext({
    key: 'morale',
    read: (ext) =>
        isRecord(ext) && typeof ext.cap === 'number' && Number.isFinite(ext.cap)
            ? { morale: { cap: ext.cap } }
            : {},
    write: (state) => state.morale,
});
