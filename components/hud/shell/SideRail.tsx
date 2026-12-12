import Link from 'next/link';
import { BookOpen } from 'lucide-react';

import {
    isViewFlyout,
    type RailProps,
    type RailViewFlyout,
    type RailViewLeaf,
} from './rail-types';

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const ITEM =
    'ds-interactive flex size-10 items-center justify-center rounded-lg border border-transparent text-hud-ink pointer-coarse:min-h-11 pointer-coarse:min-w-11 [&_svg]:size-5';

const ACTIVE = 'border-hud-accent bg-hud-panel-2 text-hud-accent-fg';

function RailLink({ leaf, active }: { leaf: RailViewLeaf; active: boolean }) {
    const Icon = leaf.icon;

    return (
        <Link
            href={leaf.href}
            aria-label={leaf.label}
            title={leaf.label}
            aria-current={active ? 'page' : undefined}
            className={cn(ITEM, active && ACTIVE)}
        >
            <Icon />
        </Link>
    );
}

function RailFlyoutMenu({
    flyout,
    activeKey,
}: {
    flyout: RailViewFlyout;
    activeKey: string | null;
}) {
    const Icon = flyout.icon;

    const active = flyout.items.some((i) => i.key === activeKey);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={flyout.label}
                    title={flyout.label}
                    aria-current={active ? 'true' : undefined}
                    className={cn(ITEM, active && ACTIVE)}
                >
                    <Icon />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start" className="w-56 p-2">
                {flyout.items.map((item) => {
                    const ItemIcon = item.icon;

                    const current = item.key === activeKey;

                    return (
                        <DropdownMenuItem key={item.key} asChild>
                            <Link
                                href={item.href}
                                aria-current={current ? 'page' : undefined}
                                className={cn(
                                    'flex items-center gap-2 border border-transparent',
                                    current && ACTIVE
                                )}
                            >
                                <ItemIcon className="size-4" />
                                {item.label}
                            </Link>
                        </DropdownMenuItem>
                    );
                })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function SideRail({ groups, activeKey, labels }: RailProps) {
    const first = groups[0]?.entries[0];

    const homeHref = first && !isViewFlyout(first) ? first.href : '/';

    return (
        <nav
            aria-label={labels.nav}
            className="flex flex-col items-center gap-1 px-3 py-3"
        >
            <Link
                href={homeHref}
                aria-label={labels.home}
                title={labels.home}
                className={cn(ITEM, 'mb-1')}
            >
                <BookOpen />
            </Link>
            {groups.map((group) => (
                <div
                    key={group.id}
                    data-rail-group={group.id}
                    data-tour={`rail.${group.id}`}
                    className="flex w-full flex-col items-center gap-1 border-t border-hud-rule pt-2"
                >
                    {group.entries.map((entry) =>
                        isViewFlyout(entry) ? (
                            <RailFlyoutMenu
                                key={entry.key}
                                flyout={entry}
                                activeKey={activeKey}
                            />
                        ) : (
                            <RailLink
                                key={entry.key}
                                leaf={entry}
                                active={entry.key === activeKey}
                            />
                        )
                    )}
                </div>
            ))}
        </nav>
    );
}
