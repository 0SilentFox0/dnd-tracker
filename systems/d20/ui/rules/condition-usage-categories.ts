import { MODULE_CONTENT_TABLES } from '@/lib/utils/rules/systems/content-tables';
import type { ConditionUsage } from '@/types/campaign/campaigns';

type NamedKey = Exclude<keyof ConditionUsage, 'battles'>;

type UsageLabel = `usage${Capitalize<NamedKey>}`;

export interface UsageCategory {
    key: NamedKey;
    label: UsageLabel;
    path: string | null;
}

const category = (key: NamedKey, path: string | null): UsageCategory => ({
    key,
    label: `usage${key[0].toUpperCase()}${key.slice(1)}` as UsageLabel,
    path,
});

const BEFORE_MODULES = [
    category('spells', 'spells'),
    category('units', 'units'),
    category('skills', 'skills'),
    category('artifacts', 'artifacts'),
];

const AFTER_MODULES = [
    category('races', 'races'),
    category('feats', 'feats'),
    category('statusEffects', null),
];

const OWN_KEYS = new Set<string>(
    [...BEFORE_MODULES, ...AFTER_MODULES].map((c) => c.key)
);

// module content tables that the usage payload reports, linked by their content kind
export const usageCategories = (usage: ConditionUsage): UsageCategory[] => [
    ...BEFORE_MODULES,
    ...MODULE_CONTENT_TABLES.filter(
        (t) => t.kind && t.key in usage && !OWN_KEYS.has(t.key)
    ).map((t) => category(t.key as NamedKey, t.kind as string)),
    ...AFTER_MODULES,
];
