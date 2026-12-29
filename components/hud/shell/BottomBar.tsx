'use client';

import { type ReactNode, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Ellipsis } from 'lucide-react';

import {
    isViewFlyout,
    railAriaLabel,
    type RailProps,
    type RailViewLeaf,
} from './rail-types';
import { UnreadDot } from './UnreadDot';

import { HUD_SURFACE } from '@/components/hud/surface';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { cn } from '@/lib/utils';

export const BOTTOM_PRIMARY_KEYS: readonly (readonly string[])[] = [
    ['overview'],
    ['battle', 'battles', 'scenario'],
    ['world', 'player-world'],
    ['my-character', 'characters'],
];

const CELL =
    'ds-interactive flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg border border-transparent px-1 text-xs text-hud-ink [&_svg]:size-5';

const ACTIVE = 'border-hud-accent text-hud-accent-fg';

const subscribe = () => () => undefined;

const flatten = (groups: RailProps['groups']): RailViewLeaf[] =>
    groups.flatMap((g) =>
        g.entries.flatMap((e) => (isViewFlyout(e) ? e.items : [e]))
    );

export function BottomBar({
    groups,
    activeKey,
    labels,
    help,
    extra,
}: RailProps & {
    /** one more entry of the sheet that is not a link */
    extra?: ReactNode;
}) {
    const [open, setOpen] = useState(false);

    const mounted = useSyncExternalStore(subscribe, () => true, () => false);

    const leaves = flatten(groups);

    const primary = BOTTOM_PRIMARY_KEYS.flatMap((candidates) => {
        const leaf = candidates
            .map((key) => leaves.find((l) => l.key === key))
            .find(Boolean);

        return leaf ? [leaf] : [];
    });

    const sheet = [
        ...leaves.map((l) => ({ ...l, active: l.key === activeKey })),
        { ...help, key: 'help', unread: false },
    ];

    // portaled: .page-transition's transform would otherwise anchor `fixed` to the page end
    const bar = (
        <div className={HUD_SURFACE}>
            <nav
                aria-label={labels.nav}
                data-bottom-bar
                className="fixed inset-x-0 bottom-0 z-40 flex h-[var(--rail-bottom-h)] items-stretch gap-1 border-t border-hud-rule bg-hud-page px-2 pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
            >
                {primary.map((leaf) => {
                    const Icon = leaf.icon;

                    const active = leaf.key === activeKey;

                    return (
                        <Link
                            key={leaf.key}
                            href={leaf.href}
                            aria-label={railAriaLabel(leaf, labels.unread)}
                            aria-current={active ? 'page' : undefined}
                            className={cn(CELL, 'relative', active && ACTIVE)}
                        >
                            <Icon />
                            {leaf.unread && (
                                <UnreadDot className="top-1 left-[calc(50%+6px)]" />
                            )}
                            <span className="max-w-full truncate">
                                {leaf.label}
                            </span>
                        </Link>
                    );
                })}
                <button
                    type="button"
                    aria-label={labels.more}
                    onClick={() => setOpen(true)}
                    className={CELL}
                >
                    <Ellipsis />
                    <span>{labels.more}</span>
                </button>
            </nav>
        </div>
    );

    return (
        <>
            {mounted && createPortal(bar, document.body)}
            <ResponsiveDialog
                open={open}
                onOpenChange={setOpen}
                title={labels.more}
                hud
            >
                <ul className="grid grid-cols-2 gap-1">
                    {sheet.map((leaf) => {
                        const Icon = leaf.icon;

                        return (
                            <li key={leaf.key}>
                                <Link
                                    href={leaf.href}
                                    aria-current={leaf.active ? 'page' : undefined}
                                    aria-label={railAriaLabel(leaf, labels.unread)}
                                    onClick={() => setOpen(false)}
                                    className={cn(
                                        'ds-interactive relative flex min-h-11 items-center gap-2 rounded-lg border border-transparent px-2 text-hud-ink',
                                        leaf.active && ACTIVE
                                    )}
                                >
                                    <Icon className="size-4 shrink-0" />
                                    <span className="truncate">{leaf.label}</span>
                                    {leaf.unread && (
                                        <UnreadDot className="top-2 left-5" />
                                    )}
                                </Link>
                            </li>
                        );
                    })}
                    {extra && <li className="empty:hidden">{extra}</li>}
                </ul>
            </ResponsiveDialog>
        </>
    );
}
