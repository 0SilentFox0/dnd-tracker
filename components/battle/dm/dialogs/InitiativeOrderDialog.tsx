'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useInitiativeOrder } from '@/lib/hooks/battle';
import type { BattleParticipant } from '@/types/battle';

interface InitiativeOrderDialogProps {
    participants: BattleParticipant[] | null;
    onClose: () => void;
    onSubmit: (order: string[]) => void;
    isPending?: boolean;
}

export function InitiativeOrderDialog({
    participants,
    ...rest
}: InitiativeOrderDialogProps) {
    const [shown, setShown] = useState(participants);

    if (participants && participants !== shown) setShown(participants);

    return (
        <Presence show={!!participants}>
            {(open) =>
                shown && (
                    <InitiativeOrderBody
                        key={shown
                            .map((p) => p.basicInfo.id)
                            .sort()
                            .join(',')}
                        open={open}
                        participants={shown}
                        {...rest}
                    />
                )
            }
        </Presence>
    );
}

function InitiativeOrderBody({
    open,
    participants,
    onClose,
    onSubmit,
    isPending,
}: Omit<InitiativeOrderDialogProps, 'participants'> & {
    open: boolean;
    participants: BattleParticipant[];
}) {
    const t = useTranslations('battleDm.initiative');

    const { order, move, isChanged } = useInitiativeOrder(
        participants.map((p) => p.basicInfo.id)
    );

    const names = new Map(
        participants.map((p) => [p.basicInfo.id, p.basicInfo.name])
    );

    return (
        <ResponsiveDialog
            open={open}
            onOpenChange={(o) => !o && onClose()}
            size="sm"
            hud
            title={t('title')}
            footer={
                <>
                    <Button type="button" variant="outline" onClick={onClose}>
                        {t('close')}
                    </Button>
                    <Button
                        type="button"
                        disabled={!isChanged || isPending}
                        onClick={() => {
                            onSubmit(order);
                            onClose();
                        }}
                    >
                        {t('apply')}
                    </Button>
                </>
            }
        >
            <ol className="space-y-1">
                {order.map((id, i) => (
                    <li
                        key={id}
                        className="flex items-center gap-2 border border-white/15 bg-[color-mix(in_srgb,var(--hud-bone)_5%,transparent)] px-2 py-1"
                    >
                        <span className="hud-sc w-6 text-right text-sm text-[var(--hud-muted)]">
                            {i + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-base">
                            {names.get(id)}
                        </span>
                        <HudButton
                            type="button"
                            className="p-1 text-hud-ink disabled:opacity-50"
                            disabled={i === 0}
                            aria-label={t('up', { name: names.get(id) ?? '' })}
                            onClick={() => move(id, i - 1)}
                        >
                            <ChevronUp className="size-4" />
                        </HudButton>
                        <HudButton
                            type="button"
                            className="p-1 text-hud-ink disabled:opacity-50"
                            disabled={i === order.length - 1}
                            aria-label={t('down', {
                                name: names.get(id) ?? '',
                            })}
                            onClick={() => move(id, i + 1)}
                        >
                            <ChevronDown className="size-4" />
                        </HudButton>
                    </li>
                ))}
            </ol>
        </ResponsiveDialog>
    );
}
