import { type RefObject, useEffect, useRef, useState } from 'react';

import { isTyping } from '@/lib/utils/common/is-typing';

/** Space as a modifier: `ref` is for pointer handlers, `held` for the render. While `blocked`, a press is ignored. */
export function useSpaceHeld(blocked: RefObject<() => boolean>) {
    const [held, setHeld] = useState(false);

    const ref = useRef(false);

    useEffect(() => {
        const set = (next: boolean) => {
            ref.current = next;
            setHeld(next);
        };

        const down = (e: KeyboardEvent) => {
            if (e.code !== 'Space' || isTyping(e.target) || blocked.current()) return;

            e.preventDefault();
            set(true);
        };

        const up = (e: KeyboardEvent) => {
            if (e.code === 'Space') set(false);
        };

        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);

        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
        };
    }, [blocked]);

    return { held, ref };
}
