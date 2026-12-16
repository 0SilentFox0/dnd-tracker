import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface RoleRoot {
    file: string;
    route: string;
    role: string;
}

const ROLE_TAG = /<RoleScope\b[^>]*>/g;

const attrOf = (tag: string, name: string) =>
    new RegExp(`\\b${name}=["']([^"']+)["']`).exec(tag)?.[1];

export const roleRootsOf = (file: string): RoleRoot[] =>
    [...readFileSync(join(process.cwd(), file), 'utf8').matchAll(ROLE_TAG)].flatMap(([tag]) => {
        const route = attrOf(tag, 'route');

        const role = attrOf(tag, 'role');

        return route && role ? [{ file, route, role }] : [];
    });

/** A `reach` skip that stops at role roots and remembers them; roots are wrapper-only (enforced by a test), roleGraph walks their children. */
export function roleRootCollector() {
    const roots = new Map<string, RoleRoot[]>();

    const skip = (file: string) => {
        if (roots.has(file)) return true;

        const found = roleRootsOf(file);

        if (found.length) roots.set(file, found);

        return found.length > 0;
    };

    return { skip, found: () => [...roots.values()].flat() };
}
