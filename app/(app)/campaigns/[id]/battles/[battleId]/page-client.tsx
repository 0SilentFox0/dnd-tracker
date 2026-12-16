'use client';

import { useTranslations } from 'next-intl';

import '@/components/hud/hud.css';
import '@/components/battle/hud/battle-hud.css';
import '@/components/hud/tool/hud-tool.css';
import { BattleSceneProvider } from '@/components/battle/scene/BattleSceneProvider';
import { BattleScreen } from '@/components/battle/scene/BattleScreen';
import { ErrorState, LoadingState } from '@/components/common/states';
import { SystemGate } from '@/components/systems/SystemGate';
import { useBattleSceneValue, useBattleTitle } from '@/lib/hooks/battle';

export function BattlePageClient({
    campaignId,
    battleId,
    userId,
}: {
    campaignId: string;
    battleId: string;
    userId: string | null;
}) {
    return (
        <StandardBattlePageClient
            campaignId={campaignId}
            battleId={battleId}
            userId={userId}
        />
    );
}

function StandardBattlePageClient({
    campaignId,
    battleId,
    userId,
}: {
    campaignId: string;
    battleId: string;
    userId: string | null;
}) {
    const t = useTranslations('battle.page');

    const { value, loading, error, retry } = useBattleSceneValue(
        campaignId,
        battleId,
        userId
    );

    const myTurn = value?.turn.isMyTurn ?? false;

    const name = value?.battle.name;

    useBattleTitle(name, myTurn);

    if (!value) {
        return (
            <div className="battle-hud flex min-h-[70dvh] items-center justify-center px-4">
                {loading ? (
                    <LoadingState
                        label={t('loading')}
                        className="w-full max-w-md"
                    />
                ) : (
                    <ErrorState
                        error={error ?? t('notFound')}
                        onRetry={error ? retry : undefined}
                        className="w-full max-w-md"
                    />
                )}
            </div>
        );
    }

    return (
        <SystemGate system={value.battle.rules.system}>
            <BattleSceneProvider value={value}>
                <BattleScreen />
            </BattleSceneProvider>
        </SystemGate>
    );
}
