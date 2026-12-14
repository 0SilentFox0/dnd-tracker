'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { MoreHorizontal } from 'lucide-react';

import { HudButton, HudIconButton } from '@/components/hud/HudButton';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { type ConfirmOptions, useConfirm } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';

export interface HudFormMenuItem {
    label: ReactNode;
    onSelect: () => void;
    tone?: 'danger';
    confirm?: ConfirmOptions;
    disabled?: boolean;
}

export function HudFormMenu({
    items,
    label,
}: {
    items: HudFormMenuItem[];
    label?: string;
}) {
    const t = useTranslations('common');

    const confirm = useConfirm();

    const select = async (item: HudFormMenuItem) => {
        if (item.confirm && !(await confirm(item.confirm))) return;

        item.onSelect();
    };

    if (items.length === 1) {
        const [item] = items;

        return (
            <HudButton
                disabled={item.disabled}
                className={cn(
                    'px-3 py-1.5 text-sm',
                    item.tone === 'danger'
                        ? 'text-hud-danger hover:bg-hud-danger/15'
                        : 'text-[var(--hud-muted)] hover:text-[var(--ink)]'
                )}
                onClick={() => void select(item)}
            >
                {item.label}
            </HudButton>
        );
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <HudIconButton aria-label={label ?? t('actions.more')}>
                    <MoreHorizontal className="size-5" aria-hidden />
                </HudIconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {items.map((item, i) => (
                    <DropdownMenuItem
                        key={i}
                        disabled={item.disabled}
                        className={cn(
                            item.tone === 'danger' && 'text-hud-danger'
                        )}
                        onSelect={() => void select(item)}
                    >
                        {item.label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
