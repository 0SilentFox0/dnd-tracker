import type { ReactNode } from 'react';

interface FieldRowProps {
    label: string;
    children: ReactNode;
}

export function FieldRow({ label, children }: FieldRowProps) {
    return (
        <div
            data-slot="world-field-row"
            className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 text-base"
        >
            <span className="min-w-0 text-hud-muted">{label}</span>
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                {children}
            </div>
        </div>
    );
}
