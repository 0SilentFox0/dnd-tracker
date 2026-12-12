import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from 'lucide-react';

import {
    isViewFlyout,
    type RailIcon,
    type RailViewFlyout,
    type RailViewLeaf,
    type SideRailProps,
} from './rail-types';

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
    'ds-interactive flex h-10 items-center rounded-lg border border-hud-rule bg-hud-panel text-hud-ink pointer-coarse:min-h-11 [&_svg]:size-6 [&_svg]:shrink-0';

const ACTIVE = 'border-hud-accent bg-hud-panel-2 text-hud-accent-fg';

const shape = (expanded: boolean) =>
    expanded ? 'w-full gap-3 px-2.5' : 'w-10 justify-center pointer-coarse:w-11';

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
            {expanded && <span className="min-w-0 flex-1 truncate text-left text-sm">{label}</span>}
            {expanded && trailing}
        </>
    );
}

function RailLink({
    leaf,
    active,
    expanded,
}: {
    leaf: RailViewLeaf;
    active: boolean;
    expanded: boolean;
}) {
    return (
        <WithTip label={leaf.label} show={!expanded}>
            <Link
                href={leaf.href}
                aria-label={leaf.label}
                aria-current={active ? 'page' : undefined}
                className={cn(ITEM, shape(expanded), active && ACTIVE)}
            >
                <Row icon={leaf.icon} label={leaf.label} expanded={expanded} />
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
                        className={cn(ITEM, shape(expanded), active && ACTIVE)}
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
                                    'flex items-center gap-2 border border-transparent',
                                    current && ACTIVE
                                )}
                            >
                                <ItemIcon className="size-5" />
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
    expansion,
}: SideRailProps) {
    const { expanded, onToggle } = expansion;

    const Toggle = expanded ? PanelLeftClose : PanelLeftOpen;

    const toggleLabel = expanded ? labels.collapse : labels.expand;

    return (
        <TooltipProvider delayDuration={150}>
            <nav
                aria-label={labels.nav}
                className={cn(
                    'flex min-h-full flex-col gap-1 py-3',
                    expanded ? 'items-stretch px-2' : 'items-center px-3'
                )}
            >
                <WithTip label={labels.home} show={!expanded}>
                    <Link
                        href={home.href}
                        aria-label={labels.home}
                        className={cn(ITEM, shape(expanded), 'mb-1')}
                    >
                        <Row icon={home.icon} label={labels.home} expanded={expanded} />
                    </Link>
                </WithTip>
                {groups.map((group) => (
                    <div
                        key={group.id}
                        data-rail-group={group.id}
                        data-tour={`rail.${group.id}`}
                        className={cn(
                            'flex w-full flex-col gap-1 border-t border-hud-rule pt-2',
                            !expanded && 'items-center'
                        )}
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
                                />
                            )
                        )}
                    </div>
                ))}
                <div
                    className={cn(
                        'mt-auto flex w-full border-t border-hud-rule pt-2',
                        !expanded && 'justify-center'
                    )}
                >
                    <WithTip label={toggleLabel} show={!expanded}>
                        <button
                            type="button"
                            aria-label={toggleLabel}
                            aria-expanded={expanded}
                            onClick={onToggle}
                            className={cn(ITEM, shape(expanded), 'border-transparent bg-transparent text-hud-muted')}
                        >
                            <Row icon={Toggle} label={toggleLabel} expanded={expanded} />
                        </button>
                    </WithTip>
                </div>
            </nav>
        </TooltipProvider>
    );
}
