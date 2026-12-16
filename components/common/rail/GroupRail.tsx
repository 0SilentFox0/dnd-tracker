'use client';

import { type DragEvent, type ReactNode, useState } from 'react';
import { ChevronRight } from 'lucide-react';

import { HudButton } from '@/components/hud/HudButton';
import { SelectField, type SelectOption } from '@/components/ui/select-field';
import { cn } from '@/lib/utils';

export interface RailItem {
    key: string;
    label: string;
    count: number;
    icon?: ReactNode;
    divider?: boolean;
    children?: RailItem[];
}

export interface RailDrop {
    accepts: (e: DragEvent, key: string) => boolean;
    onDrop: (key: string, e: DragEvent) => void;
}

interface GroupRailProps {
    items: RailItem[];
    selected: string | null;
    onSelect: (key: string | null) => void;
    allLabel: string;
    drop?: RailDrop;
    total?: number;
}

const ALL_VALUE = '__all__';

function flatten(items: RailItem[], depth = 0): SelectOption[] {
    return items.flatMap(item => [
        {
            value: item.key,
            label: `${depth ? '\u2514 ' : ''}${item.label} (${item.count})`,
        },
        ...flatten(item.children ?? [], depth + 1),
    ]);
}

function RailRow({
    label,
    count,
    icon,
    depth,
    active,
    onClick,
    toggle,
    drop,
}: {
    label: string;
    count: number;
    icon?: ReactNode;
    depth: number;
    active: boolean;
    onClick: () => void;
    toggle?: { label: string; expanded: boolean; onToggle: () => void };
    drop?: { onDragOver: (e: DragEvent) => void; onDrop: (e: DragEvent) => void };
}) {
    return (
        <div className="flex items-center">
            <HudButton
                role="treeitem"
                aria-selected={active}
                onClick={onClick}
                onDragOver={drop?.onDragOver}
                onDrop={drop?.onDrop}
                style={{ paddingInlineStart: `${0.75 + depth}rem` }}
                className={cn(
                    'flex min-w-0 flex-1 items-center gap-2 border-l-2 py-2 pr-2 text-start text-base',
                    active
                        ? 'border-hud-accent text-hud-accent-fg'
                        : 'border-transparent text-hud-muted'
                )}
            >
                {icon}
                <span className="min-w-0 flex-1 truncate">{label}</span>
                <span className="hud-num text-sm">{count}</span>
            </HudButton>
            {toggle && (
                <HudButton
                    aria-label={toggle.label}
                    aria-expanded={toggle.expanded}
                    onClick={toggle.onToggle}
                    className="grid size-8 shrink-0 place-items-center text-hud-muted"
                >
                    <ChevronRight
                        aria-hidden
                        className={cn(
                            'size-4 transition-transform',
                            toggle.expanded && 'rotate-90'
                        )}
                    />
                </HudButton>
            )}
        </div>
    );
}

function dropFor(key: string, drop?: RailDrop) {
    if (!drop) return undefined;

    return {
        onDragOver: (e: DragEvent) => {
            if (!drop.accepts(e, key)) return;

            e.preventDefault();
        },
        onDrop: (e: DragEvent) => {
            if (!drop.accepts(e, key)) return;

            e.preventDefault();
            drop.onDrop(key, e);
        },
    };
}

function renderItems(
    items: RailItem[],
    depth: number,
    ctx: {
        selected: string | null;
        expanded: string[];
        onSelect: (key: string | null) => void;
        onToggle: (key: string) => void;
        drop?: RailDrop;
    }
): ReactNode {
    return items.map(item => {
        const open =
            ctx.expanded.includes(item.key) ||
            !!item.children?.some(child => child.key === ctx.selected);

        return (
            <div
                key={item.key}
                className={cn(
                    item.divider && 'mt-2 border-t border-hud-faint-deco pt-2'
                )}
            >
                <RailRow
                    label={item.label}
                    count={item.count}
                    icon={item.icon}
                    depth={depth}
                    active={ctx.selected === item.key}
                    onClick={() => ctx.onSelect(item.key)}
                    toggle={
                        item.children?.length
                            ? {
                                  label: item.label,
                                  expanded: open,
                                  onToggle: () => ctx.onToggle(item.key),
                              }
                            : undefined
                    }
                    drop={dropFor(item.key, ctx.drop)}
                />
                {open && item.children && renderItems(item.children, depth + 1, ctx)}
            </div>
        );
    });
}

export function GroupRail({
    items,
    selected,
    onSelect,
    allLabel,
    drop,
    total: totalOverride,
}: GroupRailProps) {
    const [expanded, setExpanded] = useState<string[]>([]);

    const onToggle = (key: string) =>
        setExpanded(current =>
            current.includes(key)
                ? current.filter(k => k !== key)
                : [...current, key]
        );

    const total =
        totalOverride ?? items.reduce((sum, item) => sum + item.count, 0);

    const options = [
        { value: ALL_VALUE, label: `${allLabel} (${total})` },
        ...flatten(items),
    ];

    return (
        <>
            <div role="tree" aria-label={allLabel} className="hidden flex-col lg:flex">
                <RailRow
                    label={allLabel}
                    count={total}
                    depth={0}
                    active={selected === null}
                    onClick={() => onSelect(null)}
                />
                {renderItems(items, 0, { selected, expanded, onSelect, onToggle, drop })}
            </div>
            <div className="lg:hidden">
                <SelectField
                    aria-label={allLabel}
                    value={selected ?? ALL_VALUE}
                    onValueChange={value => onSelect(value === ALL_VALUE ? null : value)}
                    options={options}
                />
            </div>
        </>
    );
}
