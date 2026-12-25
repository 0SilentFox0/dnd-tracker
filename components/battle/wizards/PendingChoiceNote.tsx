import { useTranslations } from 'next-intl';

import { useBattleSceneData } from '@/lib/hooks/battle';
import { asShownCrit } from '@/lib/utils/battle/crit-choice/pending';

export function PendingChoiceNote() {
    const t = useTranslations('battle.critChoice');

    const { battle } = useBattleSceneData();

    // another pause, a reaction or a counter window, has its own notice
    if (!asShownCrit(battle.pendingChoice)?.triggers.length) return null;

    return (
        <p className="mt-2 text-sm text-[var(--hud-muted)] italic">
            {t('waitingNote')}
        </p>
    );
}
