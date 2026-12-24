import type { ReactNode } from 'react';
import { Trash2 } from 'lucide-react';

import './world-panels.css';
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
        <div className="world-panel-header flex items-center gap-3 lg:pe-12">
            <span className="metal-gold metal-fill flex size-12 shrink-0 items-center justify-center rounded-full border border-hud-accent">
                {badge}
            </span>
            <div className="min-w-0">
                {hideTitle ? null : (
                    <h2 className="line-clamp-3 break-words text-hud-ink">
                        {title}
                    </h2>
                )}
                <p className="line-clamp-2 text-base break-words text-hud-muted italic">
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
        <div className="mt-6 border-t border-hud-rule pt-5">
            <HudButton
                type="button"
                onClick={onClick}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-hud-crimson-fg bg-[linear-gradient(180deg,var(--color-hud-crimson),var(--color-hud-crimson-2))] px-3 text-base font-medium text-hud-crimson-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] transition-colors hover:brightness-110"
            >
                <Trash2 aria-hidden className="size-5 shrink-0" />
                {label}
            </HudButton>
        </div>
    );
}
