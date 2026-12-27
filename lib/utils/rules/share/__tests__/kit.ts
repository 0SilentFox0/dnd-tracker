import '@/lib/test/install-systems';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type CustomMechanic,
    CustomMechanicSchema,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import {
    type Scale,
    SCALE_COLORS,
    ScaleSchema,
} from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { buildPack, type PackPick } from '@/lib/utils/rules/share/export';
import type { RulesPack } from '@/lib/utils/rules/share/pack';

export const UNIT_ID = `c${'u'.repeat(24)}`;

export const SPELL_ID = `c${'s'.repeat(24)}`;

export const mechanic = (
    id: string,
    effects: object[],
    extra: object = {}
): CustomMechanic =>
    CustomMechanicSchema.parse({
        id,
        name: `Mechanic ${id}`,
        enabled: true,
        appliesTo: 'all',
        ability: {
            id,
            name: `Mechanic ${id}`,
            trigger: {
                event: effects.some((e) => 'unitId' in e)
                    ? 'action'
                    : 'turnStart',
            },
            effects,
        },
        ...extra,
    });

export const scale = (id: string, extra: object = {}): Scale =>
    ScaleSchema.parse({
        id,
        name: `Scale ${id}`,
        enabled: true,
        color: SCALE_COLORS[0],
        appliesTo: 'all',
        min: 0,
        max: 5,
        start: 0,
        visibleTo: 'all',
        keep: 'battle',
        recovery: [],
        fear: false,
        thresholds: [],
        ...extra,
    });

export const condition = (slug: string, extra: object = {}) => ({
    key: `custom:${slug}`,
    name: `Condition ${slug}`,
    description: '',
    markers: [],
    ...extra,
});

export const change = (id: string) => ({
    kind: 'changeScale',
    scale: id,
    op: 'add',
    amount: 1,
});

export interface Content {
    mechanics?: CustomMechanic[];
    scales?: Scale[];
    conditions?: ReturnType<typeof condition>[];
}

export const rulesWith = (
    { mechanics = [], scales = [], conditions = [] }: Content = {},
    base: Ruleset = DEFAULT_RULES
): Ruleset => ({
    ...base,
    customMechanics: { list: mechanics },
    scales: { list: scales },
    conditions: { ...base.conditions, custom: conditions },
});

export const everything = (rules: Ruleset): PackPick => ({
    mechanics: rules.customMechanics.list.map((m) => m.id),
    scales: rules.scales.list.map((s) => s.id),
});

export const packOf = (
    rules: Ruleset,
    names: Parameters<typeof buildPack>[2] = new Map()
): RulesPack =>
    JSON.parse(
        JSON.stringify(
            buildPack(rules, everything(rules), names, String).pack
        )
    ) as RulesPack;

export const floor = (id: string) => ({
    kind: 'flag',
    flag: 'scaleFloor',
    scale: id,
    value: 0,
});
