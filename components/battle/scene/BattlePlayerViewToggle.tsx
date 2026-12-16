'use client';

import { useTranslations } from 'next-intl';

import { PlayerViewToggle } from '@/components/common/shell/PlayerViewToggle';
import { useBattleSceneChrome } from '@/lib/hooks/battle';

export function BattlePlayerViewToggle({
    className,
    showLabel,
}: {
    className?: string;
    showLabel?: boolean;
}) {
    const t = useTranslations('battle.topBar');

    const { playerView } = useBattleSceneChrome();

    if (!playerView.available) return null;

    return (
        <PlayerViewToggle
            enabled={playerView.enabled}
            onToggle={playerView.toggle}
            labels={{ on: t('playerViewOn'), off: t('playerViewOff') }}
            showLabel={showLabel}
            className={className}
        />
    );
}
