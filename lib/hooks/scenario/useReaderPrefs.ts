'use client';

import {
    createStorageValue,
    useStorageValue,
} from '@/lib/hooks/common/storage-value';

export const READER_SIZES = ['S', 'M', 'L', 'XL'] as const;

export type ReaderSize = (typeof READER_SIZES)[number];

export type ReaderPrefs = { size: ReaderSize; notes: boolean };

const DEFAULTS: ReaderPrefs = { size: 'M', notes: true };

const isSize = (v: unknown): v is ReaderSize =>
    READER_SIZES.includes(v as ReaderSize);

const store = createStorageValue<ReaderPrefs>('scenario-reader-prefs', DEFAULTS, {
    parse: (raw) => {
        if (!raw) return DEFAULTS;

        try {
            const v = JSON.parse(raw) as Partial<ReaderPrefs> | null;

            return {
                size: isSize(v?.size) ? v.size : DEFAULTS.size,
                notes:
                    typeof v?.notes === 'boolean' ? v.notes : DEFAULTS.notes,
            };
        } catch {
            return DEFAULTS;
        }
    },
    serialize: (v) => JSON.stringify(v),
});

export function useReaderPrefs() {
    const prefs = useStorageValue(store, DEFAULTS);

    return {
        ...prefs,
        setSize: (size: ReaderSize) => store.set({ ...store.get(), size }),
        setNotes: (notes: boolean) => store.set({ ...store.get(), notes }),
    };
}
