import { SECTION_DEFAULTS } from './defaults';
import { CustomConditionSchema, sectionSchemas } from './section-shapes';
import { itemsFromShape } from './sections';

import { UnitGroupAppearanceSchema } from '@/lib/schemas/content/unit-groups';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { asRecord } from '@/lib/utils/common/records/json';
import { ACTION_BUDGET_READERS } from '@/lib/utils/rules/action-budgets/schema';

/** Lists of a section read entry by entry: read as none, the next save writes over all of them */
const ENTRY_READERS: Record<string, (raw: unknown) => unknown> = {
    'actionBudgets.budgets': ACTION_BUDGET_READERS.budgets,
    'actionBudgets.costs': ACTION_BUDGET_READERS.costs,
    'actionBudgets.limits': ACTION_BUDGET_READERS.limits,
    'conditions.custom': (raw) => {
        const kept = Array.isArray(raw) ? raw.flatMap(readCondition) : [];

        return kept.length > 0 ? kept : undefined;
    },
    'encounters.unitGroups': (raw) =>
        isRecord(raw)
            ? Object.fromEntries(
                  Object.entries(raw).filter(
                      ([, v]) => UnitGroupAppearanceSchema.safeParse(v).success
                  )
              )
            : undefined,
};

/** The condition as far as it can be read, or nothing */
export function readCondition(raw: unknown) {
    if (!isRecord(raw)) return [];

    const { shape } = CustomConditionSchema;

    const readable = (field: 'markers' | 'abilityEffects') => {
        const list = raw[field];

        return Array.isArray(list)
            ? list.filter((v) => shape[field].safeParse([v]).success)
            : [];
    };

    const parsed = CustomConditionSchema.safeParse({
        ...raw,
        markers: readable('markers'),
        ...(raw.abilityEffects !== undefined && {
            abilityEffects: readable('abilityEffects'),
        }),
    });

    return parsed.success ? [parsed.data] : [];
}

/** Items of a legacy section (all of them, or only `keys`) with schemas and defaults from section-shapes/SECTION_DEFAULTS */
export const sectionItems = (
    name: keyof typeof sectionSchemas,
    keys?: readonly string[]
) =>
    Object.fromEntries(
        Object.entries(
            itemsFromShape(
                sectionSchemas[name].shape,
                asRecord(asRecord(SECTION_DEFAULTS)[name]),
                keys
            )
        ).map(([key, item]) => [
            key,
            { ...item, upgrade: ENTRY_READERS[`${name}.${key}`] },
        ])
    );
