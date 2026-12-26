import { useSyncExternalStore } from 'react';

import { isMacPlatform } from '@/lib/utils/common/browser/hotkey';

const noop = () => () => {};

/** false in the server HTML and during hydration, so hotkey labels never mismatch. */
export function useIsMac(): boolean {
    return useSyncExternalStore(noop, isMacPlatform, () => false);
}
