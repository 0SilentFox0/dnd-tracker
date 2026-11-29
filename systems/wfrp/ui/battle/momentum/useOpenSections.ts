import { useState } from 'react';

export function useOpenSections<K extends string>() {
    const [open, setOpen] = useState<ReadonlySet<K>>(new Set());

    const close = (key: K) =>
        setOpen((cur) => {
            const next = new Set(cur);

            next.delete(key);

            return next;
        });

    const toggle = (key: K) => () =>
        setOpen((cur) => {
            const next = new Set(cur);

            if (!next.delete(key)) next.add(key);

            return next;
        });

    return { isOpen: (key: K) => open.has(key), close, toggle };
}
