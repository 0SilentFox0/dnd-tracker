import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    defineModuleExt,
    participantExt,
} from '@/lib/utils/rules/systems/module-ext';
import { D20_STATE, readTrueFlag } from '@/systems/d20/rules/public';

interface OffHandState {
    attackedWithLight?: true;
}

const parseOffHand = (raw: unknown): OffHandState | undefined =>
    isRecord(raw)
        ? { attackedWithLight: readTrueFlag(raw.attackedWithLight) }
        : undefined;

export const OFFHAND = participantExt(
    defineModuleExt(D20_STATE, 'offhand', {
        parse: parseOffHand,
        legacy: { fields: ['attackedWithLight'], read: parseOffHand },
    })
);
