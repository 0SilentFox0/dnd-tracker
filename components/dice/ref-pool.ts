export function createRefPool<T>(free: (value: T) => void, maxIdle = 0) {
    const entries = new Map<string, { value: T; refs: number }>();

    const idle = new Set<string>();

    return {
        acquire(key: string, create: () => T): T {
            let entry = entries.get(key);

            if (!entry) {
                entry = { value: create(), refs: 0 };
                entries.set(key, entry);
            }

            idle.delete(key);
            entry.refs++;

            return entry.value;
        },
        release(key: string) {
            const entry = entries.get(key);

            if (!entry || entry.refs === 0 || --entry.refs > 0) return;

            idle.add(key);

            for (const old of idle) {
                if (idle.size <= maxIdle) break;

                idle.delete(old);

                const victim = entries.get(old);

                entries.delete(old);

                if (victim) free(victim.value);
            }
        },
        forEach(fn: (value: T) => void) {
            entries.forEach((e) => fn(e.value));
        },
        clear() {
            entries.forEach((e) => free(e.value));
            entries.clear();
            idle.clear();
        },
        size: () => entries.size,
    };
}
