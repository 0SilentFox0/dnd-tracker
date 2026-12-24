'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';

import {
    HUD_CHIP_ACTIVE_CLASS,
    HUD_CHIP_CLASS,
} from '@/components/hud/page/chip-class';
import { revealInStrip } from '@/components/hud/reveal-in-strip';
import { cn } from '@/lib/utils';

interface ChipItem {
    key: string;
    label: ReactNode;
    href?: string;
    active: boolean;
    onSelect?: () => void;
}

const revealActive = (el: HTMLElement | null) =>
    revealInStrip(el?.parentElement, el, { align: 'center' });

export function HudChipTabs({
    items,
    ariaLabel,
    wrap = false,
    size = 'default',
}: {
    items: ChipItem[];
    ariaLabel: string;
    wrap?: boolean;
    size?: 'default' | 'lg';
}) {
    const chip = cn(
        HUD_CHIP_CLASS,
        size === 'lg' && 'h-10 text-base pointer-coarse:min-h-11'
    );

    return (
        <nav
            aria-label={ariaLabel}
            className={cn(
                '-mx-1 flex gap-1.5 px-1 py-1',
                wrap ? 'flex-wrap' : 'hud-scroll-x overflow-x-auto'
            )}
        >
            {items.map((it) =>
                it.href ? (
                    <Link
                        key={it.key}
                        href={it.href}
                        ref={it.active ? revealActive : undefined}
                        aria-current={it.active ? 'page' : undefined}
                        className={cn(chip, it.active && HUD_CHIP_ACTIVE_CLASS)}
                    >
                        {it.label}
                    </Link>
                ) : (
                    <button
                        key={it.key}
                        type="button"
                        ref={it.active ? revealActive : undefined}
                        aria-pressed={it.active}
                        onClick={it.onSelect}
                        className={cn(chip, it.active && HUD_CHIP_ACTIVE_CLASS)}
                    >
                        {it.label}
                    </button>
                )
            )}
        </nav>
    );
}
