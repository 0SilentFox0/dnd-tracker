import type { ComponentType } from 'react';

export function DockCell({
    icon: Icon,
    label,
    spent,
    spentLabel,
}: {
    icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
    label: string;
    spent: boolean;
    spentLabel: string;
}) {
    return (
        <span data-state={spent ? 'spent' : 'ready'} className="hud-dock-cell">
            <Icon aria-hidden />
            <span className="hud-dock-label hud-sc">{label}</span>
            <span aria-hidden className="hud-dock-count">
                {spent ? 0 : 1} / 1
            </span>
            {spent && <span className="sr-only">{spentLabel}</span>}
        </span>
    );
}
