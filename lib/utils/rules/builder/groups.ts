export const RULE_GROUP_IDS = [
    'combat',
    'survival',
    'checks',
    'magic',
    'heroes',
    'world',
    'modules',
    'mechanics',
    'advanced',
] as const;

export type RulesGroup = (typeof RULE_GROUP_IDS)[number];

export interface RuleGroupMeta {
    id: RulesGroup;
    accent: string;
    labelKey: `rulesBuilder.groups.${RulesGroup}`;
}

const ACCENTS: Record<RulesGroup, string> = {
    combat: '#c2410c',
    survival: '#b91c1c',
    checks: '#ca8a04',
    magic: '#7c3aed',
    heroes: '#0e7490',
    world: '#15803d',
    modules: '#1d4ed8',
    mechanics: '#a16207',
    advanced: '#475569',
};

/** Dashboard order; a group with no sections in the active composition is hidden by the UI */
export const RULE_GROUPS: readonly RuleGroupMeta[] = RULE_GROUP_IDS.map(
    (id) => ({
        id,
        accent: ACCENTS[id],
        labelKey: `rulesBuilder.groups.${id}`,
    })
);

export const isRulesGroup = (value: unknown): value is RulesGroup =>
    (RULE_GROUP_IDS as readonly unknown[]).includes(value);
