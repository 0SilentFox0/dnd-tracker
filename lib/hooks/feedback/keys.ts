export const feedbackKeys = {
    all: ['feedback'] as const,
    list: () => ['feedback', 'list'] as const,
    item: (id: string) => ['feedback', 'item', id] as const,
};
