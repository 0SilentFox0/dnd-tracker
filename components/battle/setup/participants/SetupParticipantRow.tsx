'use client';

import { useTranslations } from 'next-intl';
import { ArrowLeftRight, Eye, EyeOff, Minus, Plus, X } from 'lucide-react';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { Button } from '@/components/ui/button';
import { ParticipantSide } from '@/lib/constants/battle';
import { cn } from '@/lib/utils';

interface SetupParticipantRowProps {
    name: string;
    avatar: string | null;
    quantity?: number;
    side: ParticipantSide;
    reserved: number;
    actions: {
        onMoveToOtherSide: () => void;
        onRemove: () => void;
        onReserveChange: (reserved: number) => void;
    };
}

export function SetupParticipantRow({
    name,
    avatar,
    quantity,
    side,
    reserved,
    actions,
}: SetupParticipantRowProps) {
    const t = useTranslations('battleSetup.participant');

    const isAlly = side === ParticipantSide.ALLY;

    return (
        <div
            className={cn(
                'relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-hud-panel-2 transition-opacity',
                isAlly
                    ? 'border-hud-accent shadow-[0_0_0_1px_var(--hud-accent)]'
                    : 'border-hud-crimson shadow-[0_0_0_1px_var(--hud-crimson)]',
                reserved > 0 && 'opacity-60'
            )}
        >
            <div className="flex w-full min-w-0 flex-col items-center gap-2 px-2.5 pt-2.5 pb-2">
                <EntityIcon
                    src={avatar}
                    name={name}
                    alt=""
                    size={160}
                    className="aspect-square h-auto w-full rounded-lg bg-black/30 ring-1 ring-hud-rule"
                />
                <span className="w-full truncate text-center text-sm font-semibold">
                    {name}
                    {quantity != null && quantity > 1 && (
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                            ×{quantity}
                        </span>
                    )}
                </span>
            </div>
            <div className="flex w-full items-center gap-1 border-t border-hud-rule p-1.5">
                {reserved > 0 && (quantity ?? 1) > 1 && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={t('reserveLess')}
                            onClick={() =>
                                actions.onReserveChange(reserved - 1)
                            }
                        >
                            <Minus className="size-3" />
                        </Button>
                        {t('reserved', { count: reserved })}
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={t('reserveMore')}
                            onClick={() =>
                                actions.onReserveChange(reserved + 1)
                            }
                        >
                            <Plus className="size-3" />
                        </Button>
                    </span>
                )}
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="flex-1"
                    aria-pressed={reserved > 0}
                    title={reserved > 0 ? t('unreserve') : t('reserve')}
                    onClick={() =>
                        actions.onReserveChange(
                            reserved > 0 ? 0 : (quantity ?? 1)
                        )
                    }
                >
                    {reserved > 0 ? (
                        <EyeOff className="size-4" />
                    ) : (
                        <Eye className="size-4" />
                    )}
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="flex-1"
                    onClick={actions.onMoveToOtherSide}
                    title={isAlly ? t('moveToEnemies') : t('moveToAllies')}
                    aria-label={isAlly ? t('moveToEnemies') : t('moveToAllies')}
                >
                    <ArrowLeftRight className="size-4" aria-hidden />
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="flex-1"
                    onClick={actions.onRemove}
                    title={t('remove')}
                    aria-label={t('remove')}
                >
                    <X className="size-4" aria-hidden />
                </Button>
            </div>
        </div>
    );
}
