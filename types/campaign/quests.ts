import type { QuestInput } from '@/lib/schemas/campaign/quests';

export type { QuestInput };
/** A new quest is whole, an edit carries the changed fields */
export type QuestSave =
    | { id: undefined; data: QuestInput }
    | { id: string; data: Partial<QuestInput> };
export type QuestObjectiveView =
    | { hidden: true }
    | {
          hidden: false;
          id: string;
          title: string;
          completed: boolean;
          failed: boolean;
          visible: boolean;
      };
export type ObjectiveState = 'open' | 'completed' | 'failed';
export interface QuestView {
    id: string;
    title: string;
    description: string;
    kind: 'main' | 'side';
    status: 'active' | 'completed' | 'failed';
    visible: boolean;
    notes: string;
    reward: string;
    tracked: boolean;
    marker: { id: string; mapId: string; name: string } | null;
    objectives: QuestObjectiveView[];
}
export interface QuestList {
    items: QuestView[];
}

/** The dashboard card: the first few active quests and how many there are */
export interface ActiveQuestSummary {
    count: number;
    items: Array<{
        id: string;
        title: string;
        description: string | null;
        done: number;
        total: number;
    }>;
}
