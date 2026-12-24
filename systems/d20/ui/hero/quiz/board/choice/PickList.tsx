'use client';

import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react';
import { Check } from 'lucide-react';

import { EntityIcon } from '@/components/common/entity/EntityIcon';
import { HudButton } from '@/components/hud';

export interface PickRow {
    id: string;
    name: string;
    icon?: string | null;
    facts?: ReactNode;
    lead?: string;
    /** the reader has more to say than the row itself */
    more?: boolean;
    note?: string;
    locked?: boolean;
}

interface PickListProps {
    label: string;
    lockedTitle: string;
    rows: PickRow[];
    picked: { ids: readonly string[]; target: number };
    shownId: string | null;
    scrolls: boolean;
    actions: {
        toggle: (id: string) => void;
        show: (id: string) => void;
        hover: (id: string | null) => void;
    };
}

const STEP: Record<string, number> = {
    ArrowRight: 1,
    ArrowDown: 1,
    ArrowLeft: -1,
    ArrowUp: -1,
};

const PAIRED_FROM = 5;

const COMPACT_FROM = 9;

// two lines of a half-width row
const SHORT_LEAD = 50;

const columnsOf = (count: number) =>
    count < PAIRED_FROM ? 1 : count < 13 ? 2 : 3;

export const isLong = (rows: readonly PickRow[]) =>
    rows.length >= COMPACT_FROM;

/** The longer the list, the less a row says itself: the reader below tells the rest */
export function fitRows(rows: PickRow[]): PickRow[] {
    if (rows.length < PAIRED_FROM) return rows;

    if (!isLong(rows))
        return rows.map(({ lead, ...row }) => ({
            ...row,
            // a note is what sets the row apart, both do not fit
            ...(!row.note && { lead }),
            more:
                row.more || (!!lead && (!!row.note || lead.length > SHORT_LEAD)),
        }));

    return rows.map(({ lead, ...row }) => ({ ...row, more: row.more || !!lead }));
}

/** One tab stop: arrows move, Space and Enter pick, a blocked row can still be read */
export function PickList({
    label,
    lockedTitle,
    rows,
    picked: { ids, target },
    shownId,
    scrolls,
    actions,
}: PickListProps) {
    const baseId = useId();

    const listRef = useRef<HTMLDivElement>(null);

    const pressed = useRef(false);

    const open = rows.filter((r) => !r.locked);

    const locked = rows.filter((r) => r.locked);

    const ordered = [...open, ...locked];

    const stop = (
        ordered.find((r) => r.id === shownId) ??
        ordered.find((r) => ids.includes(r.id)) ??
        ordered[0]
    )?.id;

    const isFull = target > 1 && ids.length >= target;

    const onKeyDown = (e: KeyboardEvent, index: number) => {
        const next =
            e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? ordered.length - 1
                  : e.key in STEP
                    ? (index + STEP[e.key] + ordered.length) % ordered.length
                    : null;

        if (next === null) return;

        e.preventDefault();
        listRef.current
            ?.querySelectorAll<HTMLElement>('[role="option"]')
            [next]?.focus();
    };

    const option = (row: PickRow) => {
        const checked = ids.includes(row.id);

        const blocked = !checked && (row.locked || isFull);

        const id = `${baseId}-${row.id}`;

        return (
            <HudButton
                key={row.id}
                role="option"
                aria-selected={checked}
                aria-disabled={blocked || undefined}
                aria-labelledby={`${id}-name`}
                aria-describedby={`${id}-text`}
                tabIndex={row.id === stop ? 0 : -1}
                className="quiz-pick"
                data-shown={row.id === shownId || undefined}
                onPointerEnter={(e) =>
                    e.pointerType === 'mouse' && actions.hover(row.id)
                }
                onPointerLeave={() => actions.hover(null)}
                // a text that opens on press could cover the row before the click lands
                onPointerDown={() => {
                    pressed.current = true;
                }}
                onFocus={() => {
                    if (!pressed.current) actions.show(row.id);

                    pressed.current = false;
                }}
                onClick={() => {
                    pressed.current = false;
                    actions.show(row.id);

                    if (!blocked) actions.toggle(row.id);
                }}
                onKeyDown={(e) => onKeyDown(e, ordered.indexOf(row))}
            >
                {row.icon !== undefined && (
                    <EntityIcon
                        src={row.icon}
                        name={row.name}
                        size={96}
                        className="quiz-thumb"
                    />
                )}
                <span className="quiz-pick-text">
                    <span id={`${id}-name`} className="quiz-pick-name hud-sc">
                        {row.name}
                    </span>
                    <span id={`${id}-text`} className="quiz-pick-about">
                        {row.facts}
                        {row.lead && (
                            <span className="quiz-pick-lead">{row.lead}</span>
                        )}
                        {row.note && (
                            <span
                                className="quiz-pick-note"
                                data-locked={row.locked || undefined}
                            >
                                {row.note}
                            </span>
                        )}
                    </span>
                </span>
                {checked && <Check className="quiz-pick-mark" aria-hidden />}
            </HudButton>
        );
    };

    return (
        <div
            ref={listRef}
            role="listbox"
            aria-label={label}
            aria-multiselectable={target > 1}
            className="quiz-pick-list"
            data-columns={columnsOf(rows.length)}
            data-scrolls={scrolls || undefined}
            data-compact={(!scrolls && isLong(rows)) || undefined}
        >
            {open.map(option)}
            {locked.length > 0 && (
                <div
                    role="group"
                    aria-labelledby={`${baseId}-locked`}
                    className="contents"
                >
                    <p id={`${baseId}-locked`} className="quiz-pick-group">
                        {lockedTitle}
                    </p>
                    {locked.map(option)}
                </div>
            )}
        </div>
    );
}
