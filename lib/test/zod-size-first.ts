import { z } from 'zod';

/** False for zod below 4.6.6: it parses every entry before it looks at the size and cannot stop at the first error. */
export const ZOD_SIZE_FIRST = (() => {
    let parsed = 0;

    const entry = z.unknown().refine(() => {
        parsed++;

        return true;
    });

    z.array(entry).max(0).safeParse([1]);

    return parsed === 0;
})();
