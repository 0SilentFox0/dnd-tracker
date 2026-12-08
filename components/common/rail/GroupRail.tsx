'use client';

import type { ReactNode } from 'react';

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

interface GroupRailProps {
    items: RailItem[];
    selected: string | null;
    onSelect: (key: string | null) => void;
    allLabel: string;
}

const ALL_VALUE = '__all__';

function flatten(items: RailItem[], depth = 0): SelectOption[] {
    return items.flatMap(item => [
        {
            value: item.key,
            label: `${' '.repeat(depth)}${item.label} (${item.count})`,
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
}: {
    label: string;
    count: number;
    icon?: ReactNode;
    depth: number;
    active: boolean;
    onClick: () => void;
}) {
    return (
        <HudButton
            role="treeitem"
            aria-selected={active}
            onClick={onClick}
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

function renderItems(
    items: RailItem[],
    depth: number,
    selected: string | null,
    onSelect: (key: string | null) => void
): ReactNode {
    return items.map(item => (
        <div key={item.key} role="group">
            <RailRow
                label={item.label}
                count={item.count}
                icon={item.icon}
                depth={depth}
                active={selected === item.key}
                onClick={() => onSelect(item.key)}
            />
            {item.children && renderItems(item.children, depth + 1, selected, onSelect)}
        </div>
    ));
}

export function GroupRail({ items, selected, onSelect, allLabel }: GroupRailProps) {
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
                {renderItems(items, 0, selected, onSelect)}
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
