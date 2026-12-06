import { useState } from 'react';

/** Local edit state that resets when the source value changes (remote update, other tab). */
export function useSyncedState<T>(source: T) {
    const [value, setValue] = useState(source);

    const [seen, setSeen] = useState(source);

    if (!Object.is(seen, source)) {
        setSeen(source);
        setValue(source);
    }

    return [value, setValue] as const;
}
