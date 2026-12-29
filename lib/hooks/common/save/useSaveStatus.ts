import { useCallback, useEffect, useRef, useState } from 'react';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export const SAVED_FLASH_MS = 2000;

export function useSaveStatus(flashMs = SAVED_FLASH_MS) {
    const [status, setStatus] = useState<SaveStatus>('idle');

    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => () => clearTimeout(timer.current), []);

    const track = useCallback(
        async (run: () => Promise<unknown>) => {
            clearTimeout(timer.current);
            setStatus('saving');

            try {
                const result = await run();

                // null: the user called the save off
                if (result === null) {
                    setStatus('idle');

                    return false;
                }

                if (result === false) throw new Error('save failed');

                setStatus('saved');
                timer.current = setTimeout(() => setStatus('idle'), flashMs);

                return true;
            } catch {
                setStatus('error');

                return false;
            }
        },
        [flashMs]
    );

    const reset = useCallback(() => {
        clearTimeout(timer.current);
        setStatus('idle');
    }, []);

    return { status, track, reset };
}

export function usePendingSaveStatus(
    { isPending, failed }: { isPending: boolean; failed: boolean },
    flashMs = SAVED_FLASH_MS
): SaveStatus {
    const [flash, setFlash] = useState(false);

    const [was, setWas] = useState(isPending);

    if (was !== isPending) {
        setWas(isPending);

        if (was && !failed) setFlash(true);
    }

    useEffect(() => {
        if (!flash) return;

        const timer = setTimeout(() => setFlash(false), flashMs);

        return () => clearTimeout(timer);
    }, [flash, flashMs]);

    if (isPending) return 'saving';

    if (failed) return 'error';

    return flash ? 'saved' : 'idle';
}
