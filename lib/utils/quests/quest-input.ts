import type { QuestInput, QuestView } from '@/types/campaign/quests';

export type QuestObjectiveInput = QuestInput['objectives'][number];

/** Editor values of a quest, or of a new one */
export const questInputOf = (quest?: QuestView): QuestInput => ({
    title: quest?.title ?? '',
    description: quest?.description ?? '',
    kind: quest?.kind ?? 'main',
    status: quest?.status ?? 'active',
    visible: quest?.visible ?? false,
    notes: quest?.notes ?? '',
    reward: quest?.reward ?? '',
    markerId: quest?.marker?.id ?? null,
    objectives:
        quest?.objectives.flatMap((o) =>
            o.hidden
                ? []
                : [
                      {
                          title: o.title,
                          completed: o.completed,
                          failed: o.failed,
                          visible: o.visible,
                      },
                  ]
        ) ?? [],
});
