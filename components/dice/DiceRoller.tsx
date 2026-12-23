'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dices, Minus, Plus } from 'lucide-react';

import '@/components/fx/fx.css';
import { DiceStage, type DiceStageHandle } from '@/components/dice/DiceStage';
import { HudButton } from '@/components/hud';
import { useDiceStyle } from '@/lib/hooks/account';
import { useEscape } from '@/lib/hooks/common';
import {
    ROLLER_MAX_COUNT,
    ROLLER_SIDES,
    useDiceRoller,
} from '@/lib/hooks/common/useDiceRoller';
import { cn } from '@/lib/utils';
import { type DiceThrowSpec, styleDice } from '@/lib/utils/battle/fx/dice';

const stepClass =
    'flex size-8 items-center justify-center rounded-full border border-hud-rule hover:bg-hud-panel-2 disabled:opacity-50';

export function DiceRoller({
    onActiveChange,
    triggerClassName,
    label,
    overlay,
}: {
    onActiveChange?: (active: boolean) => void;
    triggerClassName?: string;
    label?: string;
    /** Portal the dice to body: needed when an ancestor would contain `fixed` */
    overlay?: boolean;
}) {
    const t = useTranslations('common.dice');

    const [open, setOpen] = useState(false);

    const stage = useRef<DiceStageHandle>(null);

    const { style } = useDiceStyle();

    useEffect(() => stage.current?.preload([style]), [style]);

    const play = useCallback(
        (spec: DiceThrowSpec) =>
            stage.current?.play(styleDice(spec, () => style, '')) ??
            Promise.resolve(),
        [style]
    );

    const { pick, result, isRolling, roll } = useDiceRoller(play);

    const { sides, count } = pick.data;

    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;

        const onDown = (e: PointerEvent) => {
            if (!root.current?.contains(e.target as Node)) setOpen(false);
        };

        document.addEventListener('pointerdown', onDown, true);

        return () => document.removeEventListener('pointerdown', onDown, true);
    }, [open]);

    // window capture runs before Radix layers, so one press closes the popover and not the sheet behind it
    useEscape(
        open,
        (e) => {
            e.stopPropagation();
            setOpen(false);
        },
        { capture: true }
    );

    const active = open || isRolling;

    useEffect(() => {
        onActiveChange?.(active);
    }, [active, onActiveChange]);

    return (
        <div ref={root} className="relative">
            <HudButton
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-label={t('open')}
                title={t('open')}
                className={
                    triggerClassName ??
                    'flex size-9 items-center justify-center rounded-full border border-hud-rule bg-hud-panel text-hud-bone hover:bg-hud-panel-2'
                }
            >
                <Dices className="size-4" />
                {label}
            </HudButton>
            {open && (
                <div
                    role="dialog"
                    data-workbench
                    aria-label={t('dialog')}
                    className="absolute top-11 right-0 w-64 space-y-3 rounded-lg border border-hud-rule bg-hud-panel p-3 text-hud-bone shadow-2xl"
                >
                    <div className="grid grid-cols-3 gap-1.5">
                        {ROLLER_SIDES.map((s) => (
                            <HudButton
                                key={s}
                                type="button"
                                aria-pressed={s === sides}
                                onClick={() => pick.set({ sides: s })}
                                className={cn(
                                    'h-9 rounded-sm border border-hud-rule text-sm font-semibold hover:bg-hud-panel-2',
                                    s === sides &&
                                        'border-hud-accent bg-hud-panel-2 text-hud-ink'
                                )}
                            >
                                d{s}
                            </HudButton>
                        ))}
                    </div>
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-hud-muted">
                            {t('count')}
                        </span>
                        <div className="flex items-center gap-2">
                            <HudButton
                                type="button"
                                aria-label={t('fewer')}
                                disabled={count <= 1}
                                onClick={() => pick.set({ count: count - 1 })}
                                className={stepClass}
                            >
                                <Minus className="size-3.5" />
                            </HudButton>
                            <span className="w-5 text-center font-semibold tabular-nums">
                                {count}
                            </span>
                            <HudButton
                                type="button"
                                aria-label={t('more')}
                                disabled={count >= ROLLER_MAX_COUNT}
                                onClick={() => pick.set({ count: count + 1 })}
                                className={stepClass}
                            >
                                <Plus className="size-3.5" />
                            </HudButton>
                        </div>
                    </div>
                    <HudButton
                        type="button"
                        disabled={isRolling}
                        onClick={() => void roll()}
                        className="h-10 w-full rounded-sm border-2 border-hud-accent bg-hud-panel-2 font-semibold text-hud-ink hover:bg-hud-panel-2 disabled:opacity-50"
                    >
                        {t('roll', { count, sides })}
                    </HudButton>
                    <div
                        aria-live="polite"
                        className={result ? 'min-h-12 text-center' : 'sr-only'}
                    >
                        {result && (
                            <>
                                <div className="text-3xl font-bold text-hud-ink tabular-nums">
                                    {result.total}
                                </div>
                                {result.values.length > 1 && (
                                    <div className="text-xs text-hud-muted">
                                        {result.values.length}d{result.sides}:{' '}
                                        {result.values.join(' + ')}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}
            <DiceStage ref={stage} overlay={overlay} />
        </div>
    );
}
