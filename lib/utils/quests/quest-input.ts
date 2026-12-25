import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import type { QuestInput, QuestView } from '@/types/quests';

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

/** The fields the editor changed: the rest may have moved on in another tab or during play */
export function changedQuestFields(
    seed: QuestInput,
    next: QuestInput
): Partial<QuestInput> {
    return Object.fromEntries(
        Object.entries(next).filter(
            ([key, value]) => !jsonEqual(seed[key as keyof QuestInput], value)
        )
    );
}
