import { useState } from 'react';

import { useErrorTotals } from '@/lib/hooks/common';

export function useClassFormValidity(setTotal: (total: number) => void) {
    const [invalid, setInvalid] = useState({
        features: false,
        subclasses: false,
    });

    const { report } = useErrorTotals((_, total) => setTotal(total));

    const track = (key: keyof typeof invalid) => (_: boolean, n: number) => {
        report(key, n);
        setInvalid((p) => (p[key] === n > 0 ? p : { ...p, [key]: n > 0 }));
    };

    return { invalid, track };
}
