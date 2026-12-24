'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

export const TILE_GRID =
    'grid grid-cols-1 gap-x-6 md:grid-cols-2 xl:grid-cols-3';

export const TILE_GRID_TALENTS = 'grid grid-cols-1 gap-x-6 lg:grid-cols-2';

export interface AdvanceRowProps {
    label: ReactNode;
    value: ReactNode;
    hint?: ReactNode;
    price: {
        cost: number | null;
        limitLabel?: string;
        outOfCareer?: number | null;
    };
    available: number;
    pending: boolean;
    onBuy: () => void;
}

export function AdvanceRow({
    label,
    value,
    hint,
    price,
    available,
    pending,
    onBuy,
}: AdvanceRowProps) {
    const { cost, limitLabel, outOfCareer } = price;

    const t = useTranslations('wfrpAdvancement.ui');

    const short = cost !== null && cost > available;

    return (
        <li className="flex min-w-0 items-center gap-3 border-b border-hud-rule py-1.5">
            <div className="min-w-0 flex-1">
                <span
                    className="block truncate text-base leading-tight"
                    title={String(label)}
                >
                    {label}
                </span>
                {(outOfCareer || hint) && (
                    <p className="flex gap-1.5 text-xs text-hud-muted">
                        {outOfCareer ? (
                            <span className="shrink-0">
                                {cost === null
                                    ? t('closedHint')
                                    : t('outOfCareer', {
                                          multiplier: outOfCareer,
                                      })}
                            </span>
                        ) : null}
                        {hint && <span className="truncate">{hint}</span>}
                    </p>
                )}
            </div>
            <b className="w-8 shrink-0 text-right text-hud-accent-fg tabular-nums">
                {value}
            </b>
            <Button
                type="button"
                size="sm"
                variant="outline"
                className="ds-interactive w-24 shrink-0 rounded-lg px-2"
                disabled={cost === null || short || pending}
                title={short ? t('needXp') : undefined}
                onClick={onBuy}
            >
                {cost === null
                    ? (limitLabel ?? t('atLimit'))
                    : t('buy', { cost })}
            </Button>
        </li>
    );
}
