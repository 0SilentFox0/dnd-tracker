'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';

import { ScenarioPageContent } from './ScenarioPageContent';
import type { SceneReading } from './useSceneReading';

import { LoadingState } from '@/components/common/states';
import type {
    EditorSlots,
    ScenarioEditSession,
    ScenarioPlay,
} from '@/lib/hooks/scenario';
import type { PlayedLookup } from '@/lib/utils/scenario/reveal';
import type { ScenarioPage } from '@/types/campaign/scenario';

const ScenarioEditor = dynamic(() => import('@/components/scenario/editor'), {
    ssr: false,
    loading: () => <LoadingState />,
});

/** The page's text: the editor over the page the session started from, or the reading view. */
export function PageStory({
    campaignId,
    page,
    edit,
    reading: { progress, collapse, sceneOrder, activeSection },
    play,
    played,
    editor,
}: {
    campaignId: string;
    page: ScenarioPage;
    edit: ScenarioEditSession;
    reading: SceneReading;
    play?: ScenarioPlay;
    played: PlayedLookup;
    editor: {
        slots: EditorSlots;
        onPickSection: (id: string) => void;
        onActiveIndex: (index: number) => void;
    };
}) {
    const t = useTranslations('scenario.pageBody');

    if (!edit.base)
        return (
            <ScenarioPageContent
                campaignId={campaignId}
                page={page}
                play={play}
                reading={{ progress, played, collapse }}
                sceneOrder={sceneOrder}
                activeSection={activeSection}
                onEdit={() => edit.start(page)}
            />
        );

    return (
        <>
            {page.content.sections.length === 0 && (
                <p className="px-11 text-sm text-muted-foreground">
                    {t('emptyEditorHint')}
                </p>
            )}
            <ScenarioEditor
                key={edit.base.version}
                campaignId={campaignId}
                page={edit.base}
                onExit={edit.stop}
                desk={{ ...editor, sceneOrder, formCarry: edit.formCarry }}
                onDraftReady={edit.onDraftReady}
            />
        </>
    );
}
