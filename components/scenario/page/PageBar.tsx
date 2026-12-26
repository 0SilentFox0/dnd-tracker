'use client';

import { ScenarioPageActions, useCompactActionItems } from './ScenarioPageActions';
import { useSceneMenu } from './useSceneMenu';
import type { SceneReading } from './useSceneReading';

import { ScenarioBar } from '@/components/scenario';
import { SectionNav } from '@/components/scenario/desk/SectionNav';
import { useMediaQuery } from '@/lib/hooks/common';
import {
    type RightSheet,
    type ScenarioEditSession,
    type useDeskZones,
    useGenerateScenarioSummary,
} from '@/lib/hooks/scenario';
import type { ScenarioPage } from '@/types/campaign/scenario';

export function PageBar({
    campaignId,
    page,
    editor: { session: edit, slot },
    reading: { sceneOrder, sectionIds, activeIndex, jumpTo, collapse },
    zones,
    ai,
    on,
}: {
    campaignId: string;
    page: ScenarioPage;
    /** `slot`: where the editor puts its save state and "Done". */
    editor: {
        session: ScenarioEditSession;
        slot: (el: HTMLElement | null) => void;
    };
    reading: SceneReading;
    zones: ReturnType<typeof useDeskZones>;
    ai: { enabled: boolean; pendingCount: number };
    on: { versions: () => void; sheet?: (name: RightSheet) => void };
}) {
    const summary = useGenerateScenarioSummary(campaignId);

    const compact = useMediaQuery('(max-width: 640px)');

    const actionProps = {
        campaignId,
        page,
        flags: { aiEnabled: ai.enabled, editing: !!edit.base },
        on: { edit: () => edit.start(page), openAi: zones.right.openAi },
    };

    const compactItems = useCompactActionItems(actionProps);

    const menu = useSceneMenu({
        campaignId,
        compact: compact ? compactItems : undefined,
        collapse,
        on: {
            // a restore overwrites the draft, so it has to be saved first
            versions: () => void edit.flush().then((ok) => ok && on.versions()),
            sheet: on.sheet,
            openAi: ai.enabled ? () => zones.right.openAi(false) : undefined,
        },
    });

    return (
        <ScenarioBar
            crumbs={{
                campaignId,
                title: page.title,
                onScenes: zones.scenes.show,
            }}
            panel={
                zones.context.show ? { onOpen: zones.context.show } : undefined
            }
            pager={
                !edit.base && sectionIds.length > 1 ? (
                    <SectionNav
                        className="sd-secnav--bar"
                        order={sceneOrder}
                        index={activeIndex}
                        ids={sectionIds}
                        onGo={jumpTo}
                    />
                ) : undefined
            }
            actions={
                <>
                    {edit.base && <span ref={slot} className="sb-bar-slot" />}
                    {!compact && (
                        <ScenarioPageActions
                            {...actionProps}
                            summary={summary}
                            proposals={{ pendingCount: ai.pendingCount }}
                        />
                    )}
                </>
            }
            menu={menu}
        />
    );
}
