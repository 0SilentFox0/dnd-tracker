import { isRecord } from '@/lib/utils/common/records/is-record';

export type OwnFields<T> = Record<keyof T, true>;

/** Keys of a stored record its reader does not know (state of a module, `ext`): a whole write must carry them over */
export const foreignKeys = (
    stored: unknown,
    own: Readonly<Record<string, true>>
): Record<string, unknown> =>
    isRecord(stored)
        ? Object.fromEntries(
              Object.entries(stored).filter(([key]) => !Object.hasOwn(own, key))
          )
        : {};
