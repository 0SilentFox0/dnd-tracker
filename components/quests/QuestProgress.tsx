'use client';
import { useTranslations } from 'next-intl';

import { questProgress } from '@/lib/utils/quests/progress';
import type { QuestView } from '@/types/campaign/quests';

export function QuestProgress({ quest }: { quest: QuestView }) {
    const t = useTranslations('quests');

    const { done, total, ratio } = questProgress(
        quest.objectives.map((o) =>
            o.hidden ? { completed: false } : o
        )
    );

    return (
        <div className="space-y-1">
            <span className="text-xs text-hud-muted">
                {t('progress', { done, total })}
            </span>
            <div className="h-1 overflow-hidden rounded-sm bg-hud-field">
                <div
                    className="h-full bg-hud-accent"
                    style={{
                        width: `${ratio * 100}%`,
                    }}
                />
            </div>
        </div>
    );
}
