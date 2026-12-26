'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';

import { Portrait } from '@/components/battle/hud';
import { HudButton } from '@/components/hud';
import {
    useBattleRules,
    useBattleSceneData,
} from '@/lib/hooks/battle';
import { useServiceActorName } from '@/lib/i18n/react/use-service-actor-name';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { formatBattleLog, renameLog } from '@/lib/utils/battle/log/lines';
import { lastAction } from '@/lib/utils/battle/view';
import { signedDelta } from '@/lib/utils/common/format/format';

export const LastActionTicker = memo(function LastActionTicker({
    onOpenLog,
}: {
    onOpenLog?: () => void;
}) {
    const t = useTranslator();

    const ts = useTranslations('battle.scene');

    const serviceActorName = useServiceActorName();

    const { battle } = useBattleSceneData();

    const { hpLabel } = useBattleRules();

    const last = lastAction(battle.battleLog ?? []);

    if (!last) return null;

    const order = battle.initiativeOrder;

    const actor = order.find((p) => p.basicInfo.id === last.actorId);

    const target = order.find(
        (p) => p.basicInfo.id === last.targets?.[0]?.participantId
    );

    const change = last.hpChanges?.[0]?.change ?? 0;

    return (
        <HudButton
            type="button"
            onClick={onOpenLog}
            className="mx-4 flex h-10 w-[calc(100%-2rem)] items-center gap-2 border-y border-white/10 text-left text-sm text-hud-text"
        >
            {actor && <Portrait participant={actor} size={24} />}
            <span className="max-w-[45%] shrink-0 truncate">
                {actor?.basicInfo.name ??
                    serviceActorName(last.actorId) ??
                    last.actorName}
            </span>
            {target && (
                <>
                    <span className="text-[var(--hud-muted)]">→</span>
                    <Portrait participant={target} size={24} />
                    <span className="truncate">{target.basicInfo.name}</span>
                </>
            )}
            {change !== 0 && (
                <b className={change > 0 ? 'text-[#e9a08f]' : 'text-[#8fd07a]'}>
                    {signedDelta(-change)}
                </b>
            )}
            {!target && change === 0 && (
                <span className="min-w-0 truncate text-[var(--hud-muted)]">
                    {formatBattleLog(t, renameLog(last, hpLabel.logLines))}
                </span>
            )}
            {onOpenLog && (
                <span className="ml-auto shrink-0 text-sm text-[var(--hud-muted)]">
                    {ts('openLog')}
                </span>
            )}
        </HudButton>
    );
});
