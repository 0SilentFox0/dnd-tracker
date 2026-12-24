'use client';

import { type KeyboardEvent, useId, useRef } from 'react';

import { type PickActions, PickOption, type PickRow } from './PickOption';

interface PickListProps {
    label: string;
    lockedTitle: string;
    rows: PickRow[];
    picked: { ids: readonly string[]; target: number };
    shownId: string | null;
    scrolls: boolean;
    actions: PickActions;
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

export const isLong = (rows: readonly unknown[]) =>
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

    const open = rows.filter((r) => !r.locked);

    const locked = rows.filter((r) => r.locked);

    const ordered = [...open, ...locked];

    const stop = (
        ordered.find((r) => r.id === shownId) ??
        ordered.find((r) => ids.includes(r.id)) ??
        ordered[0]
    )?.id;

    const isFull = target > 1 && ids.length >= target;

    // a short list of a campaign may offer nothing new, the choice must still close
    const hasFresh = rows.filter((r) => !r.owned).length >= target;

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

        return (
            <PickOption
                key={row.id}
                row={row}
                id={`${baseId}-${row.id}`}
                state={{
                    checked,
                    blocked:
                        !checked &&
                        (!!row.locked || isFull || (!!row.owned && hasFresh)),
                    shown: row.id === shownId,
                    isStop: row.id === stop,
                }}
                actions={actions}
                onKeyDown={(e) => onKeyDown(e, ordered.indexOf(row))}
            />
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
