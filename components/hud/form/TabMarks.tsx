import type { ReactNode } from 'react';

export function TabMarks({
    badge,
    invalidLabel,
}: {
    badge?: ReactNode;
    /** Set only on a tab that holds errors */
    invalidLabel?: string;
}) {
    return (
        <>
            {badge != null && (
                <span className="ml-1.5 text-xs text-hud-soft tabular-nums">
                    {badge}
                </span>
            )}
            {invalidLabel && (
                <span
                    data-invalid-dot
                    aria-label={invalidLabel}
                    className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-hud-danger"
                />
            )}
        </>
    );
}
