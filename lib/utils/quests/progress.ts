export function questProgress(
    objectives: { completed: boolean; failed?: boolean }[]
) {
    const failed = objectives.filter((o) => o.failed).length;

    const total = objectives.length - failed;

    const done = objectives.filter((o) => o.completed && !o.failed).length;

    return { done, total, ratio: total > 0 ? done / total : 0 };
}
