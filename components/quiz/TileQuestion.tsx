'use client';

import type { KeyboardEvent } from 'react';
import { useRef } from 'react';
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
    moreLabel?: string;
    onMore?: () => void;
    emptyLabel: string;
}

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
    moreLabel,
    onMore,
    emptyLabel,
}: TileQuestionProps) {
    const refs = useRef<(HTMLButtonElement | null)[]>([]);

    if (tiles.length === 0) return <p className="quiz-empty">{emptyLabel}</p>;

    const stop = tiles.some((t) => t.id === value)
        ? value
        : (tiles[0]?.id ?? null);

    const onKeyDown = (e: KeyboardEvent, i: number, id: string) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPick(id);

            return;
        }

        const step = STEP[e.key];

        if (!step) return;

        e.preventDefault();

        const next = (i + step + tiles.length) % tiles.length;

        onPick(tiles[next].id);
        refs.current[next]?.focus();
    };

    return (
        <div role="radiogroup" className="quiz-tiles">
            {tiles.map((tile, i) => {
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
                                        <Check className="size-3.5" aria-hidden />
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
            {onMore && (
                <HudButton
                    className="quiz-tile"
                    data-more
                    onClick={onMore}
                >
                    <Plus className="size-6" aria-hidden />
                    <span className="quiz-tile-label">{moreLabel}</span>
                </HudButton>
            )}
        </div>
    );
}
