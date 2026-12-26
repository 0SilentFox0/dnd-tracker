import { readFileSync } from 'node:fs';

import type { RoleRoot } from './role-roots';
import { campaignPages, collectUses, type NsUse, reach, routeGraph } from './route-namespaces';
import { slotFilesOf } from './system-slots';

import { CAMPAIGN_BASE } from '@/lib/i18n/scopes/route-scopes';
import { ROOT_NAMESPACES } from '@/lib/i18n/scopes/scopes';
import { composition } from '@/lib/utils/rules/systems/catalog';
import { SYSTEM_META } from '@/lib/utils/rules/systems/meta';

export const ALWAYS_CORE = new Set<string>([
    ...CAMPAIGN_BASE,
    ...ROOT_NAMESPACES,
    'whatsNew',
    'demoTours',
]);

const HOST_IMPORT =
    /systemUiOf|systemUiByKey|SystemDmPage|useSystemBattleUi|useSystemFx/;

/** Slots a page renders through a wrapper of `components/systems`, which the host scan skips */
const WRAPPED_SLOTS: Record<string, RegExp> = {
    DraftForm: /<SystemDraftForm\b/,
};

const NON_SLOTS = new Set(['uiIcons', 'resourceDefaults']);

const isRegistryFile = (file: string) =>
    file.startsWith('components/systems/') ||
    file.startsWith('lib/utils/rules/systems/');

const SECTION = /<SystemDmPage[\s\S]*?section=(?:["']([\w-]+)["']|\{)/;

export interface Entry {
    key: string;
    moduleIds: string[];
}

export const ENTRIES: Entry[] = SYSTEM_META.flatMap((meta) =>
    meta.keys.map((key) => key as string)
).flatMap((key) => {
    try {
        const { base, modules } = composition({ key });

        return [{ key, moduleIds: [base, ...modules] }];
    } catch {
        return [];
    }
});

export interface RoleGraph extends RoleRoot {
    files: ReadonlySet<string>;
    uses: NsUse[];
}

export function roleGraph(root: RoleRoot): RoleGraph {
    const graph = reach([root.file], true);

    const clientFiles = [...graph]
        .filter(([, modes]) => modes.has('client'))
        .map(([f]) => f);

    return { ...root, files: new Set(graph.keys()), uses: collectUses(clientFiles) };
}

export const PAGES = campaignPages();

export const GRAPHS = new Map(PAGES.map((page) => [page, routeGraph(page)]));

const hostFiles = (files: ReadonlySet<string>) =>
    [...files].filter(
        (f) => !f.startsWith('systems/') && !isRegistryFile(f)
    );

const textOf = (file: string) => readFileSync(file, 'utf8');

/** Slot components a page's core graph can render for one system, as `slot -> files`. */
export const renderedSlots = (
    page: string,
    moduleIds: readonly string[],
    graphFiles: ReadonlySet<string> = GRAPHS.get(page)!.files
): Map<string, { moduleId: string; files: string[] }> => {
    const hosts = hostFiles(graphFiles).map((f) => ({ f, text: textOf(f) }));

    const out = new Map<string, { moduleId: string; files: string[] }>();

    for (const moduleId of moduleIds) {
        const { slots, dmPages } = slotFilesOf(moduleId);

        for (const [slot, files] of slots) {
            if (NON_SLOTS.has(slot) || files.length === 0) continue;

            // `ui.hero?.PathTab`, possibly wrapped by prettier
            const re = new RegExp(
                `\\b${slot.replace('.', '\\s*\\??\\.\\s*')}\\b`
            );

            const battleOnly = slot === 'battle' || slot === 'fx';

            const wrapped = WRAPPED_SLOTS[slot];

            const hit = hosts.some(({ text }) =>
                wrapped
                    ? wrapped.test(text)
                    : (battleOnly
                        ? /useSystemBattleUi|useSystemFx|use-system-battle-ui/.test(text)
                        : HOST_IMPORT.test(text)) && re.test(text)
            );

            if (hit) out.set(`${moduleId}.${slot}`, { moduleId, files });
        }

        for (const [section, files] of dmPages) {
            const dynamic = hosts.some(
                ({ f, text }) =>
                    f === page && /<SystemDmPage/.test(text) && !SECTION.exec(text)?.[1]
            );

            const sections = hosts
                .filter(({ f }) => f === page)
                .map(({ text }) => SECTION.exec(text)?.[1])
                .filter(Boolean);

            if (dynamic || sections.includes(section))
                out.set(`${moduleId}.dmPages.${section}`, { moduleId, files });
        }
    }

    return out;
};


/** Namespace reads of the system components a page can render for one system composition. */
export const systemReads = (
    page: string,
    moduleIds: readonly string[],
    graphFiles?: ReadonlySet<string>
): (NsUse & { slot: string })[] => {
    const out: (NsUse & { slot: string })[] = [];

    for (const [slot, { moduleId, files }] of renderedSlots(
        page,
        moduleIds,
        graphFiles
    )) {
        const reached = reach(files, false, undefined, {
            mode: 'client',
            skip: (f) =>
                isRegistryFile(f) ||
                (f.startsWith('systems/') && !f.startsWith(`systems/${moduleId}/`)),
        });

        for (const u of collectUses([...reached.keys()])) out.push({ ...u, slot });
    }

    return out;
};

export const ROLE_GRAPHS = [
    ...new Map(
        [...GRAPHS.values()]
            .flatMap((g) => g.roleRoots)
            .map((r) => [`${r.file}|${r.route}|${r.role}`, roleGraph(r)])
    ).values(),
];
