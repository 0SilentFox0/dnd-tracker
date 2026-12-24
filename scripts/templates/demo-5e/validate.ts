import { type Pack, type PackRow, readPack } from '../lib/pack';
import type { PackIssue } from '../systems/types';

import '@/lib/utils/rules/systems/registry';
import { type DemoPack, DemoPackSchema } from '@/lib/schemas/demo-pack';
import { demoIds } from '@/lib/server/demo/seed/ids';
import { demoIdOf, resolveTokens } from '@/lib/server/demo/seed/tokens';
import type { PackKind } from '@/lib/utils/templates/manifest';

const IDS = demoIds('demo-5e');

/** Rows of these groups are written by a module hook, not by the pack */
const isModuleRow = (path: string) => /^artifact(s\.|Set$)/.test(path);

const messageOf = (run: () => unknown): string[] => {
    try {
        run();

        return [];
    } catch (e) {
        return [(e as Error).message];
    }
};

const repeated = (values: string[]) =>
    values.filter((value, i) => values.indexOf(value) !== i);

function includedRows(pack: Pack) {
    const rows = new Map<string, PackRow[]>();

    const missing: string[] = [];

    for (const { from, kinds } of pack.manifest.include ?? []) {
        const source = readPack(from);

        for (const [kind, selection] of Object.entries(kinds) as [
            PackKind,
            readonly string[] | 'all',
        ][]) {
            const available = source.rows[kind] ?? [];

            const chosen =
                selection === 'all'
                    ? available
                    : available.filter((row) => selection.includes(row.slug));

            if (selection !== 'all')
                missing.push(
                    ...selection
                        .filter((slug) => !chosen.some((r) => r.slug === slug))
                        .map(
                            (slug) =>
                                `include: ${from} has no ${kind} "${slug}"`
                        )
                );

            rows.set(kind, [...(rows.get(kind) ?? []), ...chosen]);
        }
    }

    const find = (kind: string, name: string) =>
        rows.get(kind)?.find((row) => row.name === name);

    return { find, missing };
}

const declaredIds = ({
    heroes,
    scenario,
    world,
    battles,
    quests,
    tracks,
}: DemoPack): string[] => {
    const sections = scenario.pages.flatMap((page) => page.content.sections);

    return [
        ...heroes,
        ...scenario.pages,
        ...sections,
        ...sections.flatMap((section) => section.rows),
        ...scenario.decks,
        ...scenario.acquaintances,
        world.map,
        ...world.places,
        ...world.layers,
        ...world.markers,
        world.session,
        ...battles,
        ...quests,
        ...tracks,
    ].map((row) => row.id);
};

function heroIssues(
    { heroes }: DemoPack,
    find: ReturnType<typeof includedRows>['find']
): string[] {
    return heroes.flatMap((hero) => {
        const cls = find('classes', hero.class);

        const subclasses = (cls?.subclasses ?? []) as { name: string }[];

        const known: [string, string, boolean][] = [
            ['race', hero.race, !!find('races', hero.race)],
            [
                'background',
                hero.background,
                !!find('backgrounds', hero.background),
            ],
            ['class', hero.class, !!cls],
            [
                'subclass',
                hero.subclass,
                subclasses.some((s) => s.name === hero.subclass),
            ],
        ];

        return known
            .filter(([, , ok]) => !ok)
            .map(([what, name]) => `${hero.name}: unknown ${what} "${name}"`);
    });
}

/** Every token of the pack names a row it declares or a row it includes from the SRD package. */
export function demoPackIssues(pack: Pack): PackIssue[] {
    const parsed = DemoPackSchema.safeParse(pack.extras);

    if (!parsed.success)
        return parsed.error.issues.map((i) => ({
            level: 'error',
            message: `${i.path.join('.') || 'extras'}: ${i.message}`,
        }));

    const { find, missing } = includedRows(pack);

    const declared = declaredIds(parsed.data);

    const messages = [
        ...missing,
        ...repeated(declared).map((id) => `id "${id}" is declared twice`),
        ...heroIssues(parsed.data, find),
    ];

    resolveTokens(parsed.data, {
        demo(path) {
            const unknown = messageOf(() => demoIdOf(IDS, path));

            messages.push(...unknown);

            if (
                unknown.length === 0 &&
                !isModuleRow(path) &&
                !declared.includes(`demo:${path}`)
            )
                messages.push(`"demo:${path}" is referenced but not declared`);

            return path;
        },
        srd(table, name) {
            if (!find(table, name))
                messages.push(
                    `${table} "${name}" is not included from the SRD pack`
                );

            return name;
        },
    });

    return [...new Set(messages)].map((message) => ({
        level: 'error',
        message,
    }));
}
