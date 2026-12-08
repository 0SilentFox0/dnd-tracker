'use client';

import type { DragEvent, ReactNode } from 'react';

import { HudButton } from '@/components/hud/HudButton';
import { SelectField, type SelectOption } from '@/components/ui/select-field';
import { cn } from '@/lib/utils';

export interface RailItem {
    key: string;
    label: string;
    count: number;
    icon?: ReactNode;
    children?: RailItem[];
}

export interface RailDrop {
    accepts: (e: DragEvent) => boolean;
    onDrop: (key: string, e: DragEvent) => void;
}

interface GroupRailProps {
    items: RailItem[];
    selected: string | null;
    onSelect: (key: string | null) => void;
    allLabel: string;
    drop?: RailDrop;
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
    drop,
}: {
    label: string;
    count: number;
    icon?: ReactNode;
    depth: number;
    active: boolean;
    onClick: () => void;
    drop?: { onDragOver: (e: DragEvent) => void; onDrop: (e: DragEvent) => void };
}) {
    return (
        <HudButton
            role="treeitem"
            aria-selected={active}
            onClick={onClick}
            onDragOver={drop?.onDragOver}
            onDrop={drop?.onDrop}
            style={{ paddingInlineStart: `${0.75 + depth}rem` }}
            className={cn(
                'flex w-full items-center gap-2 border-l-2 py-1.5 pr-3 text-start text-sm',
                active
                    ? 'border-hud-accent text-hud-accent-fg'
                    : 'border-transparent text-hud-muted'
            )}
        >
            {icon}
            <span className="min-w-0 flex-1 truncate">{label}</span>
            <span className="hud-num text-xs">{count}</span>
        </HudButton>
    );
}

function dropFor(key: string, drop?: RailDrop) {
    if (!drop) return undefined;

    return {
        onDragOver: (e: DragEvent) => {
            if (!drop.accepts(e)) return;

            e.preventDefault();
        },
        onDrop: (e: DragEvent) => {
            if (!drop.accepts(e)) return;

            e.preventDefault();
            drop.onDrop(key, e);
        },
    };
}

function renderItems(
    items: RailItem[],
    depth: number,
    selected: string | null,
    onSelect: (key: string | null) => void,
    drop?: RailDrop
): ReactNode {
    return items.map(item => (
        <div key={item.key}>
            <RailRow
                label={item.label}
                count={item.count}
                icon={item.icon}
                depth={depth}
                active={selected === item.key}
                onClick={() => onSelect(item.key)}
                drop={dropFor(item.key, drop)}
            />
            {item.children &&
                renderItems(item.children, depth + 1, selected, onSelect, drop)}
        </div>
    ));
}

export function GroupRail({
    items,
    selected,
    onSelect,
    allLabel,
    drop,
}: GroupRailProps) {
    const total = items.reduce((sum, item) => sum + item.count, 0);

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
                {renderItems(items, 0, selected, onSelect, drop)}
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
