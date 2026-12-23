'use client';

import type { KeyboardEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Check, Plus } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/OptimizedImage';
import { HudButton } from '@/components/hud';

export interface Tile {
    id: string;
    label: string;
    image?: string;
    icon?: string;
    summary?: string;
}

interface TileQuestionProps {
    tiles: Tile[];
    value: string | null;
    onPick(id: string): void;
    labels: { group?: string; empty: string; more?: string };
    onMore?: () => void;
    pageSize?: number;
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
    onMore,
    pageSize = DEFAULT_PAGE_SIZE,
}: TileQuestionProps) {
    const refs = useRef<(HTMLButtonElement | null)[]>([]);

    const [page, setPage] = useState(0);

    const pendingFocus = useRef<number | null>(null);

    useEffect(() => {
        if (pendingFocus.current === null) return;

        refs.current[pendingFocus.current]?.focus();
        pendingFocus.current = null;
    }, [page]);

    if (tiles.length === 0) return <p className="quiz-empty">{labels.empty}</p>;

    const paged = tiles.length > pageSize;

    const perPage = paged ? pageSize - 1 : tiles.length;

    const pages = Math.ceil(tiles.length / perPage);

    const current = Math.min(page, pages - 1);

    const start = current * perPage;

    const visible = tiles.slice(start, start + perPage);

    const stop = visible.some((t) => t.id === value)
        ? value
        : (visible[0]?.id ?? null);

    const onKeyDown = (e: KeyboardEvent, i: number, id: string) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPick(id);

            return;
        }

        const step = STEP[e.key];

        if (!step) return;

        e.preventDefault();

        const next = (start + i + step + tiles.length) % tiles.length;

        onPick(tiles[next].id);

        const nextPage = Math.floor(next / perPage);

        pendingFocus.current = next - nextPage * perPage;

        if (nextPage === current) {
            refs.current[pendingFocus.current]?.focus();
            pendingFocus.current = null;
        } else setPage(nextPage);
    };

    return (
        <div role="radiogroup" aria-label={labels.group} className="quiz-tiles">
            {visible.map((tile, i) => {
                const checked = tile.id === value;

                const art = tile.image ?? tile.icon;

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
                        onClick={() => onPick(tile.id)}
                        onKeyDown={(e) => onKeyDown(e, i, tile.id)}
                    >
                        {art && (
                            <span
                                className="quiz-tile-art"
                                data-kind={tile.image ? 'image' : 'icon'}
                            >
                                <OptimizedImage
                                    src={art}
                                    alt=""
                                    width={96}
                                    height={96}
                                />
                                {checked && (
                                    <span className="quiz-tile-check">
                                        <Check
                                            className="size-3.5"
                                            aria-hidden
                                        />
                                    </span>
                                )}
                            </span>
                        )}
                        <span className="quiz-tile-label hud-sc">
                            {tile.label}
                        </span>
                        {tile.summary && (
                            <span className="quiz-tile-summary">
                                {tile.summary}
                            </span>
                        )}
                    </HudButton>
                );
            })}
            {(paged || onMore) && (
                <HudButton
                    className="quiz-tile"
                    data-more
                    onClick={() =>
                        onMore ? onMore() : setPage((current + 1) % pages)
                    }
                >
                    <Plus className="size-6" aria-hidden />
                    <span className="quiz-tile-label">{labels.more}</span>
                </HudButton>
            )}
        </div>
    );
}
