import { isRecord } from '@/lib/utils/common/is-record';
import { readTrueFlag, registerD20Ext } from '@/systems/d20/rules/public';

declare module '@/systems/d20/rules/public' {
    interface D20ParticipantState {
        inspiration?: true;
        inspirationSpent?: true;
    }
}

registerD20Ext({
    key: 'inspiration',
    legacy: ['inspiration', 'inspirationSpent'],
    read: (ext, raw) => {
        const own = isRecord(ext) ? ext : undefined;

        const available = own
            ? readTrueFlag(own.available)
            : readTrueFlag(raw.inspiration);

        const spent = own
            ? readTrueFlag(own.spent)
            : readTrueFlag(raw.inspirationSpent);

        return {
            ...(available && { inspiration: true as const }),
            ...(spent && { inspirationSpent: true as const }),
        };
    },
    write: (state) =>
        state.inspiration || state.inspirationSpent
            ? {
                  ...(state.inspiration && { available: true }),
                  ...(state.inspirationSpent && { spent: true }),
              }
            : undefined,
});
