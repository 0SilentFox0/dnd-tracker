import { isRecord } from '@/lib/utils/common/is-record';
import { readTrueFlag, registerD20Ext } from '@/systems/d20/rules/public';

declare module '@/systems/d20/rules/public' {
    interface D20ParticipantState {
        attackedWithLight?: true;
    }
}

registerD20Ext({
    key: 'offhand',
    legacy: ['attackedWithLight'],
    read: (ext, raw) => {
        const own = isRecord(ext) ? ext : undefined;

        const attackedWithLight = own
            ? readTrueFlag(own.attackedWithLight)
            : readTrueFlag(raw.attackedWithLight);

        return attackedWithLight ? { attackedWithLight: true as const } : {};
    },
    write: (state) =>
        state.attackedWithLight ? { attackedWithLight: true } : undefined,
});
