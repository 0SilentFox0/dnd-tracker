import { useEffect, useRef } from 'react';

/** Tells a late answer whether whoever asked is still on screen. */
export function useMounted() {
    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;

        return () => {
            mounted.current = false;
        };
    }, []);

    return mounted;
}
