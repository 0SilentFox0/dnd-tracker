'use client';

import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, EyeOff, Square } from 'lucide-react';

import type { TransportActions } from './transport-actions';

import { HUD_FRAME_NEXT, HudButton } from '@/components/hud';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { TransportState } from '@/lib/utils/show/transport';

function NextCta({
    disabled,
    onClick,
}: {
    disabled: boolean;
    onClick(): void;
}) {
    const t = useTranslations('show');

    return (
        <TooltipProvider delayDuration={280}>
            <Tooltip>
                <TooltipTrigger asChild>
                    <HudButton
                        type="button"
                        aria-label={t('transport.next')}
                        aria-keyshortcuts="ArrowRight"
                        disabled={disabled}
                        onClick={onClick}
                        className={cn(
                            HUD_FRAME_NEXT,
                            'hud-sc inline-flex items-center gap-1 px-6 disabled:opacity-50'
                        )}
                    >
                        {t('transport.nextLabel')}
                        <ChevronRight aria-hidden className="size-5" />
                    </HudButton>
                </TooltipTrigger>
                <TooltipContent>
                    {t('transport.next')}
                    <kbd className="ml-2 rounded-sm border border-white/25 px-1.5 text-xs">
                        →
                    </kbd>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}

export function ConsoleTransport({
    state: { counter, curtain, disabled },
    actions,
    cta,
}: {
    state: TransportState;
    actions: TransportActions;
    cta: boolean;
}) {
    const t = useTranslations('show');

    return (
        <div className="flex shrink-0 items-center gap-1">
            <HudToolTile
                variant="compact"
                icon={ChevronLeft}
                label={{ name: t('transport.prev'), hotkey: '←' }}
                state={{ disabled: disabled.prev }}
                onClick={actions.prev}
            />
            <span className="min-w-12 text-center text-sm text-hud-muted tabular-nums">
                {counter}
            </span>
            {cta ? (
                <NextCta disabled={disabled.next} onClick={actions.next} />
            ) : (
                <HudToolTile
                    variant="compact"
                    icon={ChevronRight}
                    label={{ name: t('transport.next'), hotkey: '→' }}
                    state={{ disabled: disabled.next }}
                    onClick={actions.next}
                />
            )}
            <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-hud-rule" />
            <HudToolTile
                variant="compact"
                icon={EyeOff}
                label={{
                    name: t('transport.curtain'),
                    hint: t('transport.curtainTitle'),
                    hotkey: 'B',
                }}
                state={{ active: curtain, disabled: disabled.curtain }}
                onClick={actions.curtain}
            />
            <HudToolTile
                variant="compact"
                icon={Square}
                label={{ name: t('transport.end') }}
                state={{ danger: true, disabled: disabled.end }}
                onClick={actions.end}
            />
        </div>
    );
}
