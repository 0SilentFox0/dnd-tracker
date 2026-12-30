'use client';

import { useFormatter } from 'next-intl';

export function useSimNumbers() {
    const format = useFormatter();

    return {
        amount: (value: number) =>
            format.number(value, { maximumFractionDigits: 1 }),
        share: (value: number) =>
            format.number(value, {
                style: 'percent',
                maximumFractionDigits: 0,
            }),
    };
}
