'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';
import { Trophy } from 'lucide-react';

import { HudButton } from '@/components/hud';
import {
    useBattleRules,
    useBattleSceneChrome,
    useBattleSceneData,
} from '@/lib/hooks/battle';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { formatBattleLog, renameLog } from '@/lib/utils/battle/log/lines';
import { lastAction } from '@/lib/utils/battle/view';

export const BattleOverBanner = memo(function BattleOverBanner() {
    const t = useTranslator();

    const ts = useTranslations('battle.scene');

    const { battle } = useBattleSceneData();

    const { hpLabel } = useBattleRules();

    const {
        dialogs: { resultScreen },
    } = useBattleSceneChrome();

    const last = lastAction(battle.battleLog ?? []);

    return (
        <HudButton
            type="button"
            onClick={() => resultScreen.setOpen(true)}
            className="mx-4 mt-2 flex min-h-10 w-[calc(100%-2rem)] items-center justify-center gap-3 border-y border-hud-line bg-hud-panel-2 px-3 py-1.5 text-center"
        >
            <Trophy className="size-4 shrink-0 text-hud-muted" />
            <span className="hud-sc text-lg tracking-[.12em] text-[var(--ink)]">
                {ts('over')}
            </span>
            {last && (
                <span className="truncate text-sm text-hud-soft">
                    {formatBattleLog(t, renameLog(last, hpLabel.logLines))}
                </span>
            )}
        </HudButton>
    );
});
