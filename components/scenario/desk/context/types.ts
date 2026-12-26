import type { ScenarioPlay } from '@/lib/hooks/scenario';
import type { ScenarioPage } from '@/types/campaign/scenario';

export type SceneTabProps = {
    campaignId: string;
    page: ScenarioPage;
    play: ScenarioPlay;
};

export type SectionTarget = {
    activeId: string | null;
    nextLabel?: string;
    onNext?: () => void;
};
