'use client';

import { useTranslations } from 'next-intl';

import { EmptyState } from '@/components/common/states/EmptyState';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { ScenarioPageView } from '@/components/scenario';
import { Button } from '@/components/ui/button';
import type {
    ScenarioPlay,
    SectionCollapse,
    useSectionProgress,
} from '@/lib/hooks/scenario';
import type { PlayedLookup } from '@/lib/utils/scenario/reveal';
import type { ScenarioPage } from '@/types/campaign/scenario';

type Props = {
    campaignId: string;
    page: ScenarioPage;
    play: ScenarioPlay | undefined;
    reading: {
        progress: ReturnType<typeof useSectionProgress>;
        played?: PlayedLookup;
        collapse: SectionCollapse;
    };
    sceneOrder?: number | null;
    activeSection?: string | null;
    onEdit: () => void;
};

export function ScenarioPageContent({
    campaignId,
    page,
    play,
    reading,
    sceneOrder,
    activeSection,
    onEdit,
}: Props) {
    const { progress, played, collapse } = reading;

    const t = useTranslations('scenario.pageBody');

    const td = useTranslations('scenarioDesk');

    return (
        <>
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
                activeSection={activeSection}
            />
            {page.kind === 'scene' && page.content.sections.length === 0 && (
                <EmptyState
                    className="sb-empty mx-6 mt-4"
                    title={td('emptyScene')}
                    action={
                        <Button type="button" onClick={onEdit}>
                            {t('edit')}
                        </Button>
                    }
                />
            )}
            {page.kind === 'scene' && (
                <OnboardingHint id="dm.summaries" className="mx-6 mt-4 print:hidden" />
            )}
        </>
    );
}
