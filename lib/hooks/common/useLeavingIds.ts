import { useCallback, useState } from 'react';

export async function whileLeaving<T>(
    setLeaving: (leaving: boolean) => void,
    task: () => Promise<T>
): Promise<T> {
    setLeaving(true);

    try {
        return await task();
    } catch (error) {
        setLeaving(false);
        throw error;
    }
}

export function useLeavingIds() {
    const [ids, setIds] = useState<ReadonlySet<string>>(new Set());

    const leave = useCallback(
        (id: string) => setIds((cur) => new Set(cur).add(id)),
        []
    );

    const restore = useCallback(
        (id: string) =>
            setIds((cur) => {
                const next = new Set(cur);

                next.delete(id);

                return next;
            }),
        []
    );

    const guard = useCallback(
        <T>(id: string, task: () => Promise<T>) =>
            whileLeaving((on) => (on ? leave(id) : restore(id)), task),
        [leave, restore]
    );

    return { ids, leave, restore, guard };
}
