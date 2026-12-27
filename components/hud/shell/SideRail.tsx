import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from 'lucide-react';

import {
    isViewFlyout,
    railAriaLabel,
    type RailIcon,
    type RailViewFlyout,
    type RailViewLeaf,
    type SideRailProps,
} from './rail-types';
import { UnreadDot } from './UnreadDot';

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const ITEM =
    'ds-interactive flex h-12 w-full items-center gap-3 overflow-hidden rounded-lg border border-transparent px-2 text-[color-mix(in_srgb,var(--hud-accent-fg)_55%,var(--hud-muted))] hover:bg-hud-field hover:text-hud-accent-fg pointer-coarse:min-h-12 [&_svg]:size-8 [&_svg]:shrink-0';

const ACTIVE = 'border-hud-accent bg-hud-panel-2 text-hud-accent-fg';

function WithTip({
    label,
    show,
    children,
}: {
    label: string;
    show: boolean;
    children: ReactNode;
}) {
    if (!show) return children;

    return (
        <Tooltip>
            <TooltipTrigger asChild>{children}</TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
        </Tooltip>
    );
}

function Row({
    icon: Icon,
    label,
    expanded,
    trailing,
}: {
    icon: RailIcon;
    label: string;
    expanded: boolean;
    trailing?: ReactNode;
}) {
    return (
        <>
            <Icon />
            <span
                aria-hidden
                className={cn(
                    'min-w-0 flex-1 truncate text-left text-sm transition-opacity duration-[var(--motion-base)] motion-reduce:transition-none',
                    !expanded && 'opacity-0'
                )}
            >
                {label}
            </span>
            {trailing && (
                <span
                    className={cn(
                        'transition-opacity duration-[var(--motion-base)] motion-reduce:transition-none',
                        !expanded && 'opacity-0'
                    )}
                >
                    {trailing}
                </span>
            )}
        </>
    );
}

function RailLink({
    leaf,
    active,
    expanded,
    unreadLabel,
}: {
    leaf: RailViewLeaf;
    active: boolean;
    expanded: boolean;
    unreadLabel: string;
}) {
    return (
        <WithTip label={leaf.label} show={!expanded}>
            <Link
                href={leaf.href}
                aria-label={railAriaLabel(leaf, unreadLabel)}
                aria-current={active ? 'page' : undefined}
                className={cn(ITEM, 'relative', active && ACTIVE)}
            >
                <Row icon={leaf.icon} label={leaf.label} expanded={expanded} />
                {leaf.unread && <UnreadDot className="top-2 left-8" />}
            </Link>
        </WithTip>
    );
}

function RailFlyoutMenu({
    flyout,
    activeKey,
    expanded,
}: {
    flyout: RailViewFlyout;
    activeKey: string | null;
    expanded: boolean;
}) {
    const active = flyout.items.some((i) => i.key === activeKey);

    return (
        <DropdownMenu>
            <WithTip label={flyout.label} show={!expanded}>
                <DropdownMenuTrigger asChild>
                    <button
                        type="button"
                        aria-label={flyout.label}
                        aria-current={active ? 'true' : undefined}
                        className={cn(ITEM, active && ACTIVE)}
                    >
                        <Row
                            icon={flyout.icon}
                            label={flyout.label}
                            expanded={expanded}
                            trailing={<ChevronDown className="!size-4 -rotate-90 text-hud-muted" />}
                        />
                    </button>
                </DropdownMenuTrigger>
            </WithTip>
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
                                    'flex items-center gap-2 border border-transparent hover:text-hud-accent-fg',
                                    current && ACTIVE
                                )}
                            >
                                <ItemIcon className="size-6" />
                                {item.label}
                            </Link>
                        </DropdownMenuItem>
                    );
                })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function SideRail({
    groups,
    activeKey,
    labels,
    home,
    brand,
    help,
    settings,
    expansion,
}: SideRailProps) {
    const { expanded, onToggle } = expansion;

    const Toggle = expanded ? PanelLeftClose : PanelLeftOpen;

    const toggleLabel = expanded ? labels.collapse : labels.expand;

    return (
        <TooltipProvider delayDuration={150}>
            <nav
                aria-label={labels.nav}
                className="flex min-h-full flex-col gap-3 px-3 pb-3"
            >
                <div className="-mx-3 box-border flex h-[var(--rail-top)] shrink-0 items-center px-3">
                    <WithTip label={brand.label} show={!expanded}>
                        <a
                            href={brand.href}
                            aria-label={brand.label}
                            className={cn(ITEM, 'h-11 px-1')}
                        >
                            {brand.mark}
                            <span
                                aria-hidden
                                className={cn(
                                    'hud-sc min-w-0 flex-1 truncate text-left text-base text-hud-ink transition-opacity duration-[var(--motion-base)] motion-reduce:transition-none',
                                    !expanded && 'opacity-0'
                                )}
                            >
                                {brand.label}
                            </span>
                        </a>
                    </WithTip>
                </div>
                <WithTip label={labels.home} show={!expanded}>
                    <Link
                        href={home.href}
                        aria-label={labels.home}
                        className={ITEM}
                    >
                        <Row icon={home.icon} label={labels.home} expanded={expanded} />
                    </Link>
                </WithTip>
                {groups.map((group) => (
                    <div
                        key={group.id}
                        data-rail-group={group.id}
                        data-tour={`rail.${group.id}`}
                        className="flex w-full flex-col gap-3 border-t border-hud-rule/40 pt-4"
                    >
                        {group.entries.map((entry) =>
                            isViewFlyout(entry) ? (
                                <RailFlyoutMenu
                                    key={entry.key}
                                    flyout={entry}
                                    activeKey={activeKey}
                                    expanded={expanded}
                                />
                            ) : (
                                <RailLink
                                    key={entry.key}
                                    leaf={entry}
                                    active={entry.key === activeKey}
                                    expanded={expanded}
                                    unreadLabel={labels.unread}
                                />
                            )
                        )}
                    </div>
                ))}
                <div className="mt-auto flex w-full flex-col gap-3 border-t border-hud-rule/40 pt-4">
                    <WithTip label={help.label} show={!expanded}>
                        <Link
                            href={help.href}
                            aria-label={help.label}
                            aria-current={help.active ? 'page' : undefined}
                            className={cn(ITEM, help.active && ACTIVE)}
                        >
                            <Row
                                icon={help.icon}
                                label={help.label}
                                expanded={expanded}
                            />
                        </Link>
                    </WithTip>
                    <WithTip label={settings.label} show={!expanded}>
                        <Link
                            href={settings.href}
                            aria-label={settings.label}
                            className={ITEM}
                        >
                            <Row
                                icon={settings.icon}
                                label={settings.label}
                                expanded={expanded}
                            />
                        </Link>
                    </WithTip>
                    <WithTip label={toggleLabel} show={!expanded}>
                        <button
                            type="button"
                            aria-label={toggleLabel}
                            aria-expanded={expanded}
                            onClick={onToggle}
                            className={cn(ITEM, 'text-hud-muted')}
                        >
                            <Row icon={Toggle} label={toggleLabel} expanded={expanded} />
                        </button>
                    </WithTip>
                </div>
            </nav>
        </TooltipProvider>
    );
}
