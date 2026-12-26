export interface Dsu {
    find(key: string): string;
    union(a: string, b: string): boolean;
}

export function makeDsu(): Dsu {
    const parent = new Map<string, string>();

    const find = (key: string): string => {
        let root = key;

        while ((parent.get(root) ?? root) !== root)
            root = parent.get(root) as string;

        for (let cur = key; cur !== root; ) {
            const next = parent.get(cur) as string;

            parent.set(cur, root);
            cur = next;
        }

        return root;
    };

    return {
        find,
        union(a, b) {
            const ra = find(a);

            const rb = find(b);

            if (ra === rb) return false;

            parent.set(ra, rb);

            return true;
        },
    };
}
