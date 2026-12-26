import { isRecord } from '@/lib/utils/common/records/is-record';
import { defineSlot } from '@/lib/utils/rules/systems/slot';

/** The base stores nothing of its own here: modules keep their participant state in `ext[<module>]` through `defineModuleExt` */
export const D20_STATE = defineSlot<Record<string, unknown>>('d20', (raw) =>
    isRecord(raw) ? raw : undefined
);

export const readTrueFlag = (raw: unknown): true | undefined =>
    raw === true ? true : undefined;
