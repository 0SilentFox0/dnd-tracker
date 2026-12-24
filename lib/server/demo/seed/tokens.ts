import type { DemoIds } from './ids';

/** `demo:<path in demoIds>` names a row of the demo itself, `srd:<table>.<name>` a row copied from the SRD template */
const TOKEN = /^(?:demo:(.+)|srd:([a-z]+)\.(.+))$/i;

export interface TokenResolver {
    demo(path: string): string;
    srd(table: string, name: string): string;
}

export function resolveTokens<T>(value: T, to: TokenResolver): T;
export function resolveTokens(value: unknown, to: TokenResolver): unknown {
    if (typeof value === 'string') {
        const match = TOKEN.exec(value);

        if (!match) return value;

        const [, path, table, name] = match;

        return path ? to.demo(path) : to.srd(table, name);
    }

    if (Array.isArray(value)) return value.map((v) => resolveTokens(v, to));

    if (!value || typeof value !== 'object') return value;

    return Object.fromEntries(
        Object.entries(value).map(([key, v]) => [key, resolveTokens(v, to)])
    );
}

export function demoIdOf(ids: DemoIds, path: string): string {
    const id = path
        .split('.')
        .reduce<unknown>(
            (node, key) =>
                node && typeof node === 'object' && Object.hasOwn(node, key)
                    ? (node as Record<string, unknown>)[key]
                    : undefined,
            ids
        );

    if (typeof id !== 'string') throw new Error(`Unknown demo id “${path}”.`);

    return id;
}
