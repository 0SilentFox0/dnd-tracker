import type { ReactNode } from 'react';

// secondary actions are icon-only; the label stays for screen readers and as a tooltip
export const ICON_ONLY = 'w-10 gap-0 px-0';

export function ActionLabel({ children }: { children: ReactNode }) {
    return <span className="sr-only">{children}</span>;
}
