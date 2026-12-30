import type { RootSpec } from './systems-index';
import { upper } from './systems-index-facts';

type Line = NonNullable<RootSpec['blocks'][number]['line']>;

/** `, key: () => import(…)` when the layer exports the name, else nothing */
const lazyPart = (
    [exists, exported]: [Parameters<Line>[1], Parameters<Line>[2]],
    key: string,
    file: string,
    name: string
): string =>
    exists(file) && exported(file, name)
        ? `, ${key}: () => import("@/${file.replace(/(\/index)?\.ts$/, '')}").then((m) => m.${name})`
        : '';

const lazyLine =
    (withUi: boolean): Line =>
    (id, exists, exported) => {
        const probe: Parameters<typeof lazyPart>[0] = [exists, exported];

        const ui = withUi
            ? lazyPart(
                  probe,
                  'ui',
                  `systems/${id}/ui/index.ts`,
                  `${upper(id)}_MODULE_UI`
              )
            : '';

        const ability = lazyPart(
            probe,
            'ability',
            `systems/${id}/rules/ability-install.ts`,
            `${upper(id)}_ABILITY_MODULE`
        );

        return `${id}: { rules: () => import("@/systems/${id}").then((m) => m.${upper(id)}_MODULE)${ui}${ability} },`;
    };

const lazyRoot = (file: string, withUi: boolean): RootSpec => ({
    file,
    blocks: [
        {
            layer: (id) => `systems/${id}/index.ts`,
            name: (id) => `${upper(id)}_MODULE`,
            line: lazyLine(withUi),
        },
    ],
});

/** Roots that load a system only when a campaign needs it */
export const LAZY_ROOT_SPECS: readonly RootSpec[] = [
    lazyRoot('components/systems/install.ts', true),
    lazyRoot('lib/workers/battle-sim/systems.ts', false),
];
