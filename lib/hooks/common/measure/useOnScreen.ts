import { useEffect, useState } from 'react';

/** Follows the element in and out of the viewport (`useInView` latches). */
export function useOnScreen(el: Element | null): boolean {
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        if (!el || typeof IntersectionObserver === 'undefined') return;

        const observer = new IntersectionObserver((entries) => {
            const last = entries[entries.length - 1];

            if (last) setVisible(last.isIntersecting);
        });

        observer.observe(el);

        return () => observer.disconnect();
    }, [el]);

    return visible;
}
