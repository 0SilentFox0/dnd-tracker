import {
    campaignDelete,
    campaignGet,
    campaignPatch,
    campaignPost,
    campaignPut,
} from './client';

import type {
    ObjectiveState,
    QuestList,
    QuestSave,
    QuestView,
} from '@/types/campaign/quests';

export const getQuests = (id: string) => campaignGet<QuestList>(id, '/quests');
export const saveQuest = (id: string, quest: QuestSave) =>
    quest.id === undefined
        ? campaignPost<{ id: string }>(id, '/quests', quest.data)
        : campaignPut<{ id: string }>(id, `/quests/${quest.id}`, quest.data);
export const deleteQuest = (id: string, questId: string) =>
    campaignDelete(id, `/quests/${questId}`);
export const trackQuest = (id: string, questId: string, tracked: boolean) =>
    campaignPut(id, `/quests/${questId}/tracking`, { tracked });
export const setQuestStatus = (
    id: string,
    questId: string,
    status: QuestView['status']
) => campaignPatch(id, `/quests/${questId}`, { status });
export const setObjectiveState = (
    id: string,
    questId: string,
    objectiveId: string,
    state: ObjectiveState
) => campaignPatch(id, `/quests/${questId}/objectives/${objectiveId}`, { state });
