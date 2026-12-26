'use client';

import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { HudButton } from '@/components/hud';

export interface Tile {
    id: string;
    label: string;
    image?: string;
    /** replaces the picture, e.g. a collage */
    art?: ReactNode;
    disabled?: boolean;
}

interface TileQuestionProps {
    tiles: Tile[];
    value: string | null;
    onPick(id: string): void;
    labels: { group?: string; empty: string; more?: string };
    pageSize?: number;
    /** every tile at once in this many columns, no "More" tile */
    columns?: number;
    onPreview?: (id: string | null) => void;
}

const DEFAULT_PAGE_SIZE = 8;

const STEP: Record<string, number> = {
    ArrowRight: 1,
    ArrowDown: 1,
    ArrowLeft: -1,
    ArrowUp: -1,
};

export function TileQuestion({
    tiles,
    value,
    onPick,
    labels,
    pageSize = DEFAULT_PAGE_SIZE,
    columns,
    onPreview,
}: TileQuestionProps) {
    const refs = useRef<(HTMLButtonElement | null)[]>([]);

    // a page chosen by hand holds only until the value changes
    const [manual, setManual] = useState({ value, page: null as number | null });

    if (manual.value !== value) setManual({ value, page: null });

    const paged = !columns && tiles.length > pageSize;

    const perPage = paged ? pageSize - 1 : Math.max(1, tiles.length);

    const pages = Math.ceil(tiles.length / perPage);

    const valueIndex = Math.max(
        0,
        tiles.findIndex((t) => t.id === value)
    );

    const current = Math.min(
        manual.page ?? Math.floor(valueIndex / perPage),
        pages - 1
    );

    const pendingFocus = useRef<number | null>(null);

    useEffect(() => {
        if (pendingFocus.current === null) return;

        refs.current[pendingFocus.current]?.focus();
        pendingFocus.current = null;
    }, [current]);

    if (tiles.length === 0) return <p className="quiz-empty">{labels.empty}</p>;

    const start = current * perPage;

    const visible = tiles.slice(start, start + perPage);

    const stop = visible.some((t) => t.id === value)
        ? value
        : (visible.find((t) => !t.disabled)?.id ?? null);

    const onKeyDown = (e: KeyboardEvent, i: number, id: string) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPick(id);

            return;
        }

        const step = STEP[e.key];

        if (!step) return;

        e.preventDefault();

        const from = start + i;

        const next = tiles
            .map((_, n) => (from + step * n + tiles.length) % tiles.length)
            .find((n) => n !== from && !tiles[n].disabled);

        if (next === undefined) return;

        onPick(tiles[next].id);

        const nextPage = Math.floor(next / perPage);

        pendingFocus.current = next - nextPage * perPage;

        if (nextPage === current) {
            refs.current[pendingFocus.current]?.focus();
            pendingFocus.current = null;
        } else setManual({ value, page: nextPage });
    };

    return (
        <div
            role="radiogroup"
            aria-label={labels.group}
            className="quiz-tiles"
            data-fit={columns ? 'true' : undefined}
            style={
                columns ? ({ '--tiles': columns } as CSSProperties) : undefined
            }
            onMouseLeave={() => onPreview?.(null)}
        >
            {visible.map((tile, i) => {
                const checked = tile.id === value;

                return (
                    <HudButton
                        key={tile.id}
                        ref={(el) => {
                            refs.current[i] = el;
                        }}
                        role="radio"
                        aria-checked={checked}
                        tabIndex={tile.id === stop ? 0 : -1}
                        className="quiz-tile"
                        disabled={tile.disabled}
                        onMouseEnter={() => onPreview?.(tile.id)}
                        onFocus={() => onPreview?.(tile.id)}
                        onBlur={() => onPreview?.(null)}
                        onClick={() => onPick(tile.id)}
                        onKeyDown={(e) => onKeyDown(e, i, tile.id)}
                    >
                        <span className="quiz-tile-art">
                            {tile.art ??
                                (tile.image ? (
                                    <OptimizedImage
                                        src={tile.image}
                                        alt=""
                                        width={256}
                                        height={256}
                                    />
                                ) : (
                                    <span aria-hidden>
                                        {tile.label.charAt(0)}
                                    </span>
                                ))}
                        </span>
                        <span className="quiz-tile-label hud-sc">
                            {tile.label}
                        </span>
                    </HudButton>
                );
            })}
            {paged && (
                <HudButton
                    className="quiz-tile"
                    data-more
                    onClick={() =>
                        setManual({ value, page: (current + 1) % pages })
                    }
                >
                    <Plus className="size-6" aria-hidden />
                    <span className="quiz-tile-label">{labels.more}</span>
                </HudButton>
            )}
        </div>
    );
}
