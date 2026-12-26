'use client';

import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';

import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HudButton } from '@/components/hud';
import { actionIcon } from '@/components/hud/icons/battle';
import { BattleStatus } from '@/lib/constants/battle';
import {
    useBattleSceneActions,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneStatus,
    useTurnTimer,
} from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

const NextTurnIcon = actionIcon.nextTurn;

export function RoundBadge({ className }: { className?: string }) {
    const t = useTranslations('battle.topBar');

    const {
        battle: { currentRound, status },
        viewer: { isDM, readOnly },
        turn: { current },
    } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const pending = useBattleSceneStatus().pending.has('nextTurn');

    const { connection } = useBattleSceneChrome();

    const slot = useHudSlot();

    // the full label does not fit a narrow block
    const narrow = !!slot && slot.px.w <= 365;

    const canAdvance = isDM && !readOnly && status === BattleStatus.ACTIVE;

    const hint = current
        ? t('nextTurnHint', { name: current.basicInfo.name })
        : t('nextTurnHintNoName');

    return (
        <span
            data-tour="battle.topbar"
            className={cn('flex items-center', className)}
        >
            <span
                className={cn(
                    'hud-frame-panel hud-sc flex h-[50px] items-center gap-2.5 px-6 text-xl text-hud-ink max-md:h-9 max-md:gap-1.5 max-md:px-4 max-md:text-base',
                    narrow && 'gap-1.5 px-3'
                )}
            >
                {t('round', { round: currentRound })}
                <i
                    role="img"
                    aria-label={t(
                        connection === 'connected' ? 'connected' : 'connecting'
                    )}
                    title={t(
                        connection === 'connected' ? 'connected' : 'connecting'
                    )}
                    className={cn(
                        'size-1.5 rounded-full',
                        connection === 'connected'
                            ? 'bg-hud-good'
                            : 'animate-[hud-pulse_1.2s_infinite] bg-hud-ember'
                    )}
                />
            </span>
            {canAdvance && (
                <>
                    <svg
                        viewBox="0 0 22 40"
                        aria-hidden
                        className="relative z-[1] -mx-[7px] h-10 w-[22px] shrink-0 fill-hud-inset stroke-hud-accent stroke-[1.2] max-md:h-7 max-md:w-4"
                    >
                        <path d="M11 6 17 20 11 34 5 20z" />
                        <path
                            d="M11 12.5 14.2 20 11 27.5 7.8 20z"
                            className="fill-hud-ember stroke-none"
                        />
                        <path d="M11 0v6M11 34v6M1 20h4M17 20h4" />
                    </svg>
                    <HudButton
                        type="button"
                        disabled={pending}
                        data-tour="battle.next-turn"
                        aria-label={hint}
                        title={hint}
                        onClick={() => actions.nextTurn.mutate({})}
                        className={cn(
                            'hud-frame-next hud-sc pointer-events-auto relative flex items-center gap-2.5 px-9 tracking-[.06em] focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50 max-md:gap-1.5 max-md:px-4',
                            narrow && 'gap-1.5 px-4'
                        )}
                    >
                        {pending ? (
                            <Loader2
                                className="size-4 animate-spin"
                                aria-hidden
                            />
                        ) : (
                            <NextTurnIcon className="size-4" aria-hidden />
                        )}
                        {narrow ? (
                            <span>{t('nextTurnShort')}</span>
                        ) : (
                            <>
                                <span className="max-md:hidden">
                                    {t('nextTurn')}
                                </span>
                                <span className="md:hidden">
                                    {t('nextTurnShort')}
                                </span>
                            </>
                        )}
                    </HudButton>
                </>
            )}
        </span>
    );
}

export function BattleTopBar({
    className = 'pointer-events-none absolute top-3 left-3 z-20 max-md:top-1.5 max-md:left-1.5',
}: {
    className?: string;
}) {
    useTurnTimer();

    return <RoundBadge className={className} />;
}
