import { defineModuleExt, withExtEntry } from './module-ext';

import { isRecord } from '@/lib/utils/common/records/is-record';

export type SystemData = Record<string, unknown>;

export interface SystemSlot {
    key: string;
    data: unknown;
}

export interface SlotCodec<T> {
    key: string;
    read(slot: SystemSlot | undefined | null): T | undefined;
    write(data: T, prev?: SystemSlot | null): SystemSlot;
    extend<E>(
        module: string,
        parse: (raw: unknown) => E | undefined
    ): SlotCodec<E>;
}

const prevData = (
    key: string,
    prev: SystemSlot | undefined | null
): Record<string, unknown> =>
    prev?.key === key && isRecord(prev.data) ? prev.data : {};

export const systemSlotOf = (
    slot: SystemSlot | undefined
): { system?: SystemSlot } => (slot ? { system: slot } : {});

export const defineSlot = <T>(
    key: string,
    parse: (raw: unknown) => T | undefined
): SlotCodec<T> => {
    const codec: SlotCodec<T> = {
        key,
        read: (slot) => (slot?.key === key ? parse(slot.data) : undefined),
        write: (data, prev) => {
            const ext = prevData(key, prev).ext;

            if (ext === undefined || !isRecord(data) || 'ext' in data)
                return { key, data };

            return { key, data: { ...data, ext } };
        },
        extend: <E>(
            module: string,
            parseExt: (raw: unknown) => E | undefined
        ): SlotCodec<E> => ({
            key,
            read: defineModuleExt(codec, module, { parse: parseExt }).read,
            write: (data, prev) => ({
                key,
                data: withExtEntry(prevData(key, prev), module, data),
            }),
            extend: codec.extend,
        }),
    };

    return codec;
};
