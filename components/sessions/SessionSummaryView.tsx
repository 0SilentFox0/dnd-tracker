'use client';

import { useTranslations } from 'next-intl';

import { SummaryBattles } from './summary/SummaryBattles';
import { SummaryHeroes, SummaryLoot } from './summary/SummaryHeroes';
import { SummarySection } from './summary/SummarySection';
import {
    SummaryQuests,
    SummaryScenes,
    SummaryTravel,
} from './summary/SummaryStory';

import { HudPanel } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import type { SessionDetail } from '@/types/campaign/sessions';

export function SessionSummaryView({
    detail,
    retell,
}: {
    detail: SessionDetail;
    retell?: { run: () => void; pending: boolean };
}) {
    const t = useTranslations('session.detail');

    const tCard = useTranslations('session.card');

    const { summary } = detail;

    if (!summary) {
        return <p className="text-sm text-hud-muted">{t('unavailable')}</p>;
    }

    const { headline } = summary;

    const stats = [
        ['battles', headline.battles],
        ['victories', headline.victories],
        ['downed', headline.downed],
        ['crits', headline.crits],
        ['levelUps', headline.levelUps],
        ['quests', headline.questsCompleted],
    ] as const;

    return (
        <div className="flex flex-col gap-4">
            <HudPanel as="section">
                <dl className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                    {stats.map(([key, value]) => (
                        <div key={key} className="flex flex-col">
                            <dt className="text-xs text-hud-muted">
                                {tCard(key)}
                            </dt>
                            <dd className="text-base font-medium text-hud-ink tabular-nums">
                                {value}
                            </dd>
                        </div>
                    ))}
                </dl>
            </HudPanel>

            <SummaryBattles battles={summary.battles} />
            <SummaryHeroes heroes={summary.heroes} />
            <SummaryLoot heroes={summary.heroes} />
            <SummaryTravel travel={summary.travel} />
            <SummaryQuests quests={summary.quests} />
            <SummaryScenes scenes={summary.scenes} />

            {(summary.ai || retell) && (
                <SummarySection title={t('sections.ai')}>
                    {summary.ai && (
                        <p className="text-sm leading-relaxed whitespace-pre-line text-hud-bone">
                            {summary.ai.text}
                        </p>
                    )}
                    {retell && (
                        <div>
                            <Button
                                variant="outline"
                                disabled={retell.pending}
                                onClick={retell.run}
                            >
                                {retell.pending ? t('retelling') : t('retell')}
                            </Button>
                        </div>
                    )}
                </SummarySection>
            )}
        </div>
    );
}
