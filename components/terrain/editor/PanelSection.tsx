'use client';

import { type ReactNode,useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { cn } from '@/lib/utils';

interface PanelSectionProps {
    title: string;
    icon?: ReactNode;
    defaultOpen?: boolean;
    children: ReactNode;
}

export function PanelSection({ title, icon, defaultOpen = false, children }: PanelSectionProps) {
    const [open, setOpen] = useState(defaultOpen);

    const bodyId = useId();

    return (
        <section className="ds-inset rounded-xl">
            <HudButton
                aria-expanded={open}
                aria-controls={bodyId}
                onClick={() => setOpen((v) => !v)}
                className="ds-interactive flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-base font-semibold text-hud-ink"
            >
                {icon && (
                    <span aria-hidden className="text-hud-accent-fg">
                        {icon}
                    </span>
                )}
                <span className="min-w-0 flex-1 truncate">{title}</span>
                <ChevronDown
                    aria-hidden
                    className={cn('size-4 shrink-0 text-hud-muted transition-transform', open && 'rotate-180')}
                />
            </HudButton>
            <div id={bodyId} hidden={!open} className="px-3 pb-3">
                {children}
            </div>
        </section>
    );
}
