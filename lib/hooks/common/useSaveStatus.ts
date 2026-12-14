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
                await run();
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
