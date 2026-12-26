'use client';

import { useTranslations } from 'next-intl';

import { SummaryMore, SummarySection } from './SummarySection';

import { HudPill } from '@/components/hud/page';
import type { SessionSummary } from '@/types/campaign/sessions';

export function SummaryTravel({ travel }: { travel: SessionSummary['travel'] }) {
    const t = useTranslations('session.detail');

    if (travel.legs <= 0 && travel.rests <= 0) return null;

    return (
        <SummarySection title={t('sections.travel')}>
            <p className="text-sm text-hud-ink">
                {t('legs', { count: travel.legs })} ·{' '}
                {t('rests', { count: travel.rests })}
            </p>
            {travel.places.length > 0 && (
                <p className="text-xs text-hud-muted">
                    {travel.places.join(' → ')}
                </p>
            )}
        </SummarySection>
    );
}

export function SummaryQuests({ quests }: { quests: SessionSummary['quests'] }) {
    const t = useTranslations('session.detail');

    if (quests.items.length === 0) return null;

    return (
        <SummarySection title={t('sections.quests')}>
            <ul className="flex flex-col gap-2 text-sm text-hud-ink">
                {quests.items.map((quest) => (
                    <li key={quest.id}>
                        <p className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{quest.title}</span>
                            <HudPill tone="meta">
                                {quest.completed
                                    ? t('questCompleted')
                                    : t('questProgress')}
                            </HudPill>
                            {quest.dmOnly && (
                                <HudPill tone="danger">{t('dmOnly')}</HudPill>
                            )}
                        </p>
                        {quest.objectivesDone.length > 0 && (
                            <ul className="text-xs text-hud-muted">
                                {quest.objectivesDone.map((o) => (
                                    <li key={o.title}>
                                        {o.title}
                                        {o.dmOnly &&
                                            !quest.dmOnly &&
                                            ` (${t('dmOnly')})`}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </li>
                ))}
                <SummaryMore count={quests.more} />
            </ul>
        </SummarySection>
    );
}

export function SummaryScenes({ scenes }: { scenes: SessionSummary['scenes'] }) {
    const t = useTranslations('session.detail');

    if (scenes.items.length === 0) return null;

    return (
        <SummarySection title={t('sections.scenes')}>
            <ul className="flex flex-col gap-1 text-sm text-hud-ink">
                {scenes.items.map((scene) => (
                    <li key={scene.id}>
                        <span className="font-medium">{scene.title}</span>
                        {scene.chapters.length > 0 && (
                            <span className="text-xs text-hud-muted">
                                {` · ${scene.chapters.join(', ')}`}
                            </span>
                        )}
                    </li>
                ))}
                <SummaryMore count={scenes.more} />
            </ul>
        </SummarySection>
    );
}
