import type { ReactNode } from 'react';
import { Trash2 } from 'lucide-react';

import { HudButton } from '@/components/hud';

export function WorldPanelHeader({
    badge,
    title,
    subtitle,
    hideTitle = false,
}: {
    badge: ReactNode;
    title: string;
    subtitle: string;
    hideTitle?: boolean;
}) {
    return (
        <div className="world-panel-header mb-2 flex items-center gap-3 pb-3 pe-24">
            <span className="metal-gold metal-fill flex size-14 shrink-0 items-center justify-center rounded-full border border-hud-accent">
                {badge}
            </span>
            <div className="min-w-0">
                {hideTitle ? null : (
                    <h2 className="hud-sc truncate text-lg text-hud-ink">
                        {title}
                    </h2>
                )}
                <p className="truncate text-sm italic text-hud-muted">
                    {subtitle}
                </p>
            </div>
        </div>
    );
}

export function QuietDeleteButton({
    label,
    onClick,
}: {
    label: string;
    onClick(): void;
}) {
    return (
        <HudButton
            type="button"
            onClick={onClick}
            className="mt-6 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#c8504a] bg-[linear-gradient(180deg,#a8322d,#6b1a17)] px-3 text-sm font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] transition-colors hover:brightness-110"
        >
            <Trash2 aria-hidden className="size-4" />
            {label}
        </HudButton>
    );
}
