'use client';

import { useTranslations } from 'next-intl';
import { Swords, X } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { useBattleBriefs } from '@/lib/hooks/battles';

export function BattleChip({
    campaignId,
    battleId,
    onRemove,
}: {
    campaignId: string;
    battleId: string;
    onRemove: () => void;
}) {
    const t = useTranslations('scenario.bindings');

    const { data: briefs } = useBattleBriefs(campaignId);

    const battle = briefs?.find((b) => b.id === battleId);

    return (
        <span className="sb-chip sb-bind">
            <Swords className="size-3.5 shrink-0" aria-hidden />
            <span className="sb-chip-name">
                {battle?.name ?? (briefs && t('battleMissing'))}
            </span>
            <HudButton
                type="button"
                aria-label={t('unbindBattle')}
                onClick={onRemove}
            >
                <X className="size-3" />
            </HudButton>
        </span>
    );
}
