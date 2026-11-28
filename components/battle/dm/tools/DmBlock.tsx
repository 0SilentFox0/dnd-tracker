'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, type LucideIcon } from 'lucide-react';

import { HudButton } from '@/components/hud';
import type { DmLayoutBlockId } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

interface DmBlockProps {
    id: DmLayoutBlockId;
    icon: LucideIcon;
    open: boolean;
    onToggle(): void;
    children: ReactNode;
    'data-tour'?: string;
}

export function DmBlock({
    id,
    icon: Icon,
    open,
    onToggle,
    children,
    'data-tour': dataTour,
}: DmBlockProps) {
    const t = useTranslations('battleDm.blocks');

    return (
        <section data-block={id}>
            <HudButton
                data-tour={dataTour}
                aria-expanded={open}
                onClick={onToggle}
                className="ds-interactive flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium text-[var(--ink)]"
            >
                <Icon aria-hidden className="size-4 shrink-0" />
                <span className="flex-1">{t(id)}</span>
                <ChevronDown
                    aria-hidden
                    className={cn(
                        'size-4 shrink-0 motion-safe:transition-transform',
                        open && 'rotate-180'
                    )}
                />
            </HudButton>
            <div
                data-open={open || undefined}
                className="grid grid-rows-[0fr] data-[open]:grid-rows-[1fr] motion-safe:transition-[grid-template-rows]"
            >
                <div className="overflow-hidden" inert={!open}>
                    <div className="flex flex-wrap gap-1 px-1 pt-1 pb-2">
                        {children}
                    </div>
                </div>
            </div>
        </section>
    );
}
