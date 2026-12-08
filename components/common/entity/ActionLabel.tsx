import type { ReactNode } from 'react';

// below lg the button shrinks to its icon; the label stays for screen readers and as a tooltip
export const ICON_BELOW_LG = 'max-lg:w-10 max-lg:gap-0 max-lg:px-0';

export function ActionLabel({ children }: { children: ReactNode }) {
    return <span className="max-lg:sr-only">{children}</span>;
}
