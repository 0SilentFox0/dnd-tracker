import type { RootSpec } from './systems-index';
import { upper } from './systems-index-facts';

export const imp =
    (name: (id: string) => string, from: (id: string) => string) =>
    (id: string) =>
        `import { ${name(id)} } from "${from(id)}";`;

/** Roots that gather the zod schemas of the systems into core schemas */
export const SCHEMA_ROOT_SPECS: readonly RootSpec[] = [
    {
        file: 'lib/schemas/characters/systems-hero.ts',
        blocks: [
            {
                layer: (id) => `systems/${id}/rules/hero-fields.ts`,
                line: imp(
                    (id) => `${upper(id)}_HERO_SCHEMAS`,
                    (id) => `@/systems/${id}/rules/hero-fields`
                ),
            },
            {
                layer: (id) => `systems/${id}/rules/hero-fields.ts`,
                line: (id) => `...${upper(id)}_HERO_SCHEMAS,`,
            },
        ],
    },
    {
        file: 'lib/utils/rules/systems/content-columns.ts',
        blocks: [
            {
                layer: (id) => `systems/${id}/rules/content-columns.ts`,
                line: imp(
                    (id) => `${upper(id)}_CONTENT_COLUMNS`,
                    (id) => `@/systems/${id}/rules/content-columns`
                ),
            },
            {
                layer: (id) => `systems/${id}/rules/content-columns.ts`,
                line: (id) => `...${upper(id)}_CONTENT_COLUMNS,`,
            },
        ],
    },
    {
        file: 'lib/utils/abilities/schema/system-effects.ts',
        blocks: [
            {
                layer: (id) => `systems/${id}/rules/ability-effects.ts`,
                line: imp(
                    (id) => `${upper(id)}_EFFECT_SCHEMAS`,
                    (id) => `@/systems/${id}/rules/ability-effects`
                ),
            },
            {
                layer: (id) => `systems/${id}/rules/ability-effects.ts`,
                line: (id) => `${upper(id)}_EFFECT_SCHEMAS,`,
            },
        ],
    },
    {
        file: 'lib/utils/abilities/schema/system-flags.ts',
        blocks: [
            {
                layer: (id) => `systems/${id}/rules/ability-flags.ts`,
                line: imp(
                    (id) => `${upper(id)}_FLAG_SCHEMAS`,
                    (id) => `@/systems/${id}/rules/ability-flags`
                ),
            },
            {
                layer: (id) => `systems/${id}/rules/ability-flags.ts`,
                line: (id) => `${upper(id)}_FLAG_SCHEMAS,`,
            },
        ],
    },
    {
        file: 'lib/utils/abilities/schema/system-triggers.ts',
        blocks: [
            {
                layer: (id) => `systems/${id}/rules/ability-triggers.ts`,
                line: imp(
                    (id) => `${upper(id)}_TRIGGER_SCHEMAS`,
                    (id) => `@/systems/${id}/rules/ability-triggers`
                ),
            },
            {
                layer: (id) => `systems/${id}/rules/ability-triggers.ts`,
                line: (id) => `${upper(id)}_TRIGGER_SCHEMAS,`,
            },
        ],
    },
    {
        file: 'lib/utils/abilities/schema/module-effects.ts',
        blocks: [
            {
                layer: (id) => `systems/${id}/rules/ability-module-effects.ts`,
                line: imp(
                    (id) => `${upper(id)}_MODULE_EFFECT_SCHEMAS`,
                    (id) => `@/systems/${id}/rules/ability-module-effects`
                ),
            },
            {
                layer: (id) => `systems/${id}/rules/ability-module-effects.ts`,
                line: (id) => `${upper(id)}_MODULE_EFFECT_SCHEMAS,`,
            },
        ],
    },
];
