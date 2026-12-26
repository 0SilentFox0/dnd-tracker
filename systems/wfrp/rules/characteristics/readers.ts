import { wfrpExt } from '../extensions';
import type { CharacteristicReader } from './extension-types';
import type { CharacteristicParts } from './parts';

import { isRecord } from '@/lib/utils/common/records/is-record';

type PartKey = keyof CharacteristicParts;

/** Readers of every group, whatever a campaign switches off */
export const characteristicReaders = (): readonly CharacteristicReader[] =>
    wfrpExt().characteristicReaders ?? [];

export const partKeys = (
    where: (reader: CharacteristicReader) => unknown = () => true
): PartKey[] =>
    characteristicReaders()
        .filter(where)
        .map((r) => r.key);

export const readParts = (raw: Record<string, unknown>): CharacteristicParts =>
    Object.fromEntries(
        characteristicReaders().flatMap(({ key, read }) => {
            const state = read(raw[key]);

            return state === undefined ? [] : [[key, state]];
        })
    );

export const omitParts = <T extends object>(
    value: T,
    keys: readonly PartKey[]
): Omit<T, PartKey> & CharacteristicParts =>
    Object.fromEntries(
        Object.entries(value).filter(
            ([key]) => !(keys as readonly string[]).includes(key)
        )
    ) as Omit<T, PartKey> & CharacteristicParts;

export const pickParts = (
    value: unknown,
    keys: readonly PartKey[]
): CharacteristicParts =>
    isRecord(value)
        ? Object.fromEntries(
              keys.flatMap((key) =>
                  value[key] === undefined ? [] : [[key, value[key]]]
              )
          )
        : {};
