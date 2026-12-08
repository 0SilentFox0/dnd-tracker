import type { ReactNode } from 'react';

// opt-in compact mode: icon only, the label stays for screen readers and as a tooltip
export const ICON_ONLY = 'w-10 gap-0 px-0';

export function ActionLabel({
    children,
    iconOnly = true,
}: {
    children: ReactNode;
    iconOnly?: boolean;
}) {
    return iconOnly ? <span className="sr-only">{children}</span> : <>{children}</>;
}
