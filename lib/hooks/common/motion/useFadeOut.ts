import { useCallback, useEffect, useRef, useState } from 'react';

export const FADE_OUT_MS = 250;

export function useFadeOut(ms = FADE_OUT_MS) {
    const [leaving, setLeaving] = useState(false);

    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => () => clearTimeout(timer.current), []);

    const fade = useCallback(
        (then: () => void) => {
            setLeaving(true);
            timer.current = setTimeout(then, ms);
        },
        [ms]
    );

    const restore = useCallback(() => setLeaving(false), []);

    return { leaving, fade, restore };
}
