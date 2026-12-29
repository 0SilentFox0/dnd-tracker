'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    Eye,
} from 'lucide-react';

import { HUD_GLASS, HudButton, HudIconButton } from '@/components/hud';
import {
    type HudBlockKey,
    toggleHudAll,
    useHudAllHidden,
    useHudBlock,
} from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';
import { keyName } from '@/lib/utils/common/hud-layout';
import type { HudBlockId } from '@/types/battle/interface';

// the blocks battle.hudBlocks names; the rest are named by the layout editor's texts
const NAMED = [
    'hero',
    'dock',
    'initiative',
    'tools',
    'palette',
    'dm',
    'call',
] as const;

const isNamed = (block: string): block is (typeof NAMED)[number] =>
    (NAMED as readonly string[]).includes(block);

export function HudBlock({
    block,
    edge,
    align = 'start',
    className,
    detachedButton,
    ignoreAll,
    children,
}: {
    block: HudBlockKey;
    edge: 'top' | 'bottom' | 'left' | 'right';
    align?: 'start' | 'center' | 'end';
    className?: string;
    /** round fold handle placed by these classes; children stay rendered when collapsed (they draw their own compact state) */
    detachedButton?: string;
    ignoreAll?: boolean;
    children: ReactNode;
}) {
    const t = useTranslations('battle.hudBlocks');

    const tLayout = useTranslations('battleInterface');

    const { collapsed, hidden, allHidden, toggle } = useHudBlock(
        block,
        ignoreAll
    );

    const name = keyName<HudBlockId>(
        block,
        (id) => (isNamed(id) ? t(`names.${id}`) : tLayout(`blocks.${id}`)),
        (own) => tLayout('copyName', { name: own })
    );

    const row = edge === 'left' || edge === 'right';

    const Chevron = row
        ? (edge === 'right') === collapsed
            ? ChevronLeft
            : ChevronRight
        : (edge === 'bottom') === collapsed
          ? ChevronUp
          : ChevronDown;

    const compact = Boolean(detachedButton);

    const buttonFirst = edge === 'bottom' || edge === 'right';

    const button = (
        <HudButton
            type="button"
            hidden={allHidden}
            aria-expanded={!collapsed}
            aria-label={t(collapsed ? 'show' : 'hide', { name })}
            title={t(collapsed ? 'show' : 'hide', { name })}
            onClick={toggle}
            className={
                compact
                    ? cn(
                          'hud-fold pointer-events-auto absolute z-10 focus-visible:ring-2 focus-visible:outline-none',
                          detachedButton
                      )
                    : cn(
                          'pointer-events-auto flex h-10 items-center justify-center gap-1 rounded-xl text-[var(--ink)] focus-visible:ring-2 focus-visible:outline-none',
                          collapsed
                              ? `${HUD_GLASS} hud-sc px-3 text-sm tracking-[.08em]`
                              : 'w-10 border border-white/15 bg-black/30 hover:bg-white/10',
                          align === 'end' && 'self-end',
                          align === 'center' && 'self-center'
                      )
            }
        >
            <Chevron aria-hidden className={compact ? undefined : 'size-4'} />
            {collapsed && !compact && name}
        </HudButton>
    );

    return (
        <div
            data-hud-block={block}
            hidden={allHidden}
            className={cn(
                row ? 'flex flex-row items-start' : 'flex flex-col',
                className
            )}
        >
            {buttonFirst && !compact && button}
            <div
                hidden={compact ? allHidden : hidden}
                className="contents"
            >
                {children}
            </div>
            {(!buttonFirst || compact) && button}
        </div>
    );
}

export function HudRestoreButton() {
    const t = useTranslations('battle.hudBlocks');

    if (!useHudAllHidden()) return null;

    return (
        <HudIconButton
            type="button"
            aria-label={t('hotkey')}
            onClick={toggleHudAll}
            className={`${HUD_GLASS} pointer-events-auto absolute right-3 bottom-3 z-50 flex items-center justify-center rounded-lg text-[var(--ink)] opacity-70 hover:opacity-100 focus-visible:ring-2 focus-visible:outline-none`}
        >
            <Eye className="size-4" aria-hidden />
        </HudIconButton>
    );
}
