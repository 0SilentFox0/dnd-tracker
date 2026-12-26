'use client';

import { useState } from 'react';

/** Keeps the last non-null value so an exiting overlay can still render its data. */
export function useLastDefined<T>(value: T | null | undefined) {
    const [last, setLast] = useState(value);

    if (value != null && value !== last) setLast(value);

    return last;
}
