'use client';
import type { ComponentProps } from 'react';
import { useTranslations } from 'next-intl';

import { QuestDetails } from './QuestDetails';
import { QuestSidebar } from './QuestSidebar';

import { HudPanel } from '@/components/hud/page';
import type { useQuestActions } from '@/lib/hooks/quests';
import type { QuestView } from '@/types/campaign/quests';

function detailActions(
    quest: QuestView,
    actions: ReturnType<typeof useQuestActions>,
    edit: () => void
): ComponentProps<typeof QuestDetails>['actions'] {
    return {
        edit,
        track: () =>
            actions.track.mutate({ id: quest.id, tracked: !quest.tracked }),
        setStatus: (status) =>
            actions.setStatus.mutate({ id: quest.id, status }),
        setObjective: (objectiveId, state) =>
            actions.setObjectiveStatus.mutate({
                questId: quest.id,
                objectiveId,
                state,
            }),
        pending:
            actions.track.isPending ||
            actions.setStatus.isPending ||
            actions.setObjectiveStatus.isPending,
    };
}

/** The list on one side, the open quest on the other */
export function JournalSpread({
    campaignId,
    isDM,
    quests,
    search,
    actions,
}: {
    campaignId: string;
    isDM: boolean;
    quests: { items: QuestView[]; open: QuestView | null | undefined };
    search: { value: string; set: (value: string) => void };
    actions: {
        select: (id: string) => void;
        edit: (quest: QuestView) => void;
        quest: ReturnType<typeof useQuestActions>;
    };
}) {
    const t = useTranslations('quests');

    const { open } = quests;

    return (
        <HudPanel className="overflow-hidden !p-0">
            <div className="grid min-w-0 lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
                <QuestSidebar
                    search={search}
                    quests={quests.items}
                    selection={{ id: open?.id, set: actions.select }}
                />
                {open ? (
                    <QuestDetails
                        quest={open}
                        campaignId={campaignId}
                        isDM={isDM}
                        actions={detailActions(open, actions.quest, () =>
                            actions.edit(open)
                        )}
                    />
                ) : (
                    <p className="p-6 text-hud-muted">{t('select')}</p>
                )}
            </div>
        </HudPanel>
    );
}
