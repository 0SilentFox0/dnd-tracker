'use client';

import { useTranslations } from 'next-intl';
import { Eye } from 'lucide-react';

import { HUD_TOP_TILE, HudButton } from '@/components/hud';
import { useBattleSceneChrome } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

export function BattleDmViewTile({ phone = false }: { phone?: boolean }) {
    const t = useTranslations('battle.topBar');

    const { playerView } = useBattleSceneChrome();

    if (!playerView.available || !playerView.enabled) return null;

    return (
        <HudButton
            onClick={playerView.toggle}
            title={`${t('dmView')} (P)`}
            className={cn(
                HUD_TOP_TILE,
                'h-10 gap-1.5 px-3 text-sm',
                phone && 'px-2'
            )}
        >
            <Eye className="size-4" aria-hidden />
            {t('dmView')}
        </HudButton>
    );
}
