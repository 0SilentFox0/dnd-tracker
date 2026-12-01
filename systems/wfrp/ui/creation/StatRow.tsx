'use client';

import { useTranslations } from 'next-intl';
import { ArrowDown, ArrowUp } from 'lucide-react';

import type { WfrpDraftFormState } from './types';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import {
    FREE_POINT_MAX,
    FREE_POINT_MIN,
} from '@/systems/wfrp/rules/advancement/rules';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
} from '@/systems/wfrp/rules/characteristics/keys';

export function StatRow({
    form,
    statKey,
    index,
    value,
    total,
}: {
    form: WfrpDraftFormState;
    statKey: CharacteristicKey;
    index: number;
    value: number;
    total: number;
}) {
    const t = useTranslations('wfrpCreation.stats');

    const tg = useTranslations('gameTerms.characteristics');

    const { mode, points, setPoint, swap } = form.stats;

    return (
        <li className="flex min-h-11 items-center gap-2 rounded-lg border border-hud-line px-3 py-1">
            <span className="min-w-0 flex-1 text-sm">
                {tg(`${statKey}.label`)}
            </span>
            {mode === 'free' ? (
                <BoundedNumberInput
                    aria-label={t('value', {
                        characteristic: tg(`${statKey}.label`),
                    })}
                    className="min-h-11 w-16 text-center"
                    value={points[index]}
                    min={FREE_POINT_MIN}
                    max={form.stats.freeMax ?? FREE_POINT_MAX}
                    onCommit={(v) => setPoint(index, v)}
                    onValueChange={(v) => setPoint(index, v)}
                />
            ) : (
                <b
                    data-testid={`stat-${statKey}`}
                    className="w-8 text-center tabular-nums"
                >
                    {form.shown(`stat${index}`, value)}
                </b>
            )}
            <span className="w-16 text-right text-sm text-hud-muted tabular-nums">
                {t('total', { total: total })}
            </span>
            {mode === 'rearranged' && (
                <>
                    <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        aria-label={`${t('up')}: ${tg(`${statKey}.label`)}`}
                        disabled={index === 0}
                        onClick={() => swap(index, index - 1)}
                    >
                        <ArrowUp aria-hidden />
                    </Button>
                    <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        aria-label={`${t('down')}: ${tg(`${statKey}.label`)}`}
                        disabled={index === CHARACTERISTIC_KEYS.length - 1}
                        onClick={() => swap(index, index + 1)}
                    >
                        <ArrowDown aria-hidden />
                    </Button>
                </>
            )}
        </li>
    );
}
