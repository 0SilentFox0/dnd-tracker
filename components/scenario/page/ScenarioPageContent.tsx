'use client';

import { useTranslations } from 'next-intl';

import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import {
    ScenarioLayout,
    ScenarioPageView,
    ScenarioSummaryPanel,
    ScenarioToc,
    type TocControl,
    tocItems,
} from '@/components/scenario';
import { Disclosure } from '@/components/ui/disclosure';
import type {
    ScenarioPlay,
    SectionCollapse,
    useSectionProgress,
} from '@/lib/hooks/scenario';
import type { ScenarioPage } from '@/types/scenario';

type Props = {
    campaignId: string;
    page: ScenarioPage;
    play: ScenarioPlay | undefined;
    reading: {
        progress: ReturnType<typeof useSectionProgress>;
        played: Parameters<typeof tocItems>[2];
        collapse: SectionCollapse;
    };
    toc: TocControl;
    sceneOrder?: number | null;
};

function SummarySection({
    campaignId,
    pageId,
}: {
    campaignId: string;
    pageId: string;
}) {
    const t = useTranslations('scenario.summary');

    return (
        <>
            <OnboardingHint id="dm.summaries" className="mb-3 text-left" />
            <Disclosure
                className="mb-4 rounded-lg border bg-card/75 p-3"
                summary={
                    <span className="text-sm font-medium">{t('title')}</span>
                }
            >
                <div className="mt-3">
                    <ScenarioSummaryPanel
                        campaignId={campaignId}
                        pageId={pageId}
                    />
                </div>
            </Disclosure>
        </>
    );
}

export function ScenarioPageContent({
    campaignId,
    page,
    play,
    reading,
    toc,
    sceneOrder,
}: Props) {
    const { progress, played, collapse } = reading;

    return (
        <ScenarioLayout
            toc={
                <ScenarioToc
                    items={tocItems(
                        page.content.sections,
                        page.kind === 'hero',
                        played
                    )}
                    {...toc}
                    onPick={collapse.expand}
                />
            }
        >
            {page.kind === 'scene' && (
                <SummarySection campaignId={campaignId} pageId={page.id} />
            )}
            <ScenarioPageView
                page={page}
                campaignId={campaignId}
                play={play}
                progress={{
                    onPlayed: (id, v) => {
                        collapse.expand(id);
                        void progress.setPlayed(id, v).catch(() => {});
                    },
                    onRevealed: (id, v) => {
                        collapse.expand(id);
                        void progress.setRevealed(id, v).catch(() => {});
                    },
                    pending: progress.isPending,
                    played,
                }}
                collapse={collapse}
                sceneOrder={sceneOrder}
            />
        </ScenarioLayout>
    );
}
