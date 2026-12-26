'use client';

import {
    createStorageFlag,
    useStorageValue,
} from '@/lib/hooks/common/storage-value';

const railHidden = createStorageFlag('scenario-context-hidden', false);

export function useContextRail(): [boolean, (value: boolean) => void] {
    return [useStorageValue(railHidden, false), railHidden.set];
}
