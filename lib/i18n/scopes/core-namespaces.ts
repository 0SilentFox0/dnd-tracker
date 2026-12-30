export const CAMPAIGN_NAMESPACES = [
    'common',
    'validation',
    'onboarding',
    'races',
    'skills',
    'classes',
    'feats',
    'backgrounds',
    'artifacts',
    'music',
    'soundboard',
    'choices',
    'campaigns',
    'dashboard',
    'reference',
    'characters',
    'characterProfile',
    'inventory',
    'rest',
    'spells',
    'spellEditor',
    'editors',
    'units',
    'abilities',
    'abilityRegistry',
    'abilityEditor',
    'rules',
    'rulesBuilder',
    'rulesWeight',
    'actionBudgets',
    'ruleBook',
    'rulesShare',
    'rulesSimulator',
    'rulePresets',
    'scenario',
    'scenarioGraph',
    'scenarioDesk',
    'show',
    'showEditor',
    'acquaintances',
    'world',
    'session',
    'call',
    'maps',
    'tileLabels',
    'mapStamps',
    'terrain',
    'terrainEntry',
    'worldLocation',
    'worldEditor',
    'richPage',
    'characterQuiz',
    'heroColours',
    'heroStory',
    'compendium',
    'contentImport',
    'gameTerms',
    'abilityText',
    'battleTerms',
    'battleInterface',
    'interfaceEditor',
    'worldInterface',
] as const;

export const BATTLE_NAMESPACES = [
    'battleCommon',
    'battle',
    'battleWizards',
    'battleDm',
    'battleSetup',
    'battleLog',
    'battleActions',
] as const;

export const BATTLE_PLAN_NAMESPACES = ['battlePlan'] as const;

const SITE_NAMESPACES = [
    'errors',
    'auth',
    'demoTours',
    'whatsNew',
    'help',
    'feedback',
    'diceStyle',
    'billing',
    'quests',
    'ai',
    'assistant',
    'compendiumReport',
    'helpPage',
] as const;

const DM_NAMESPACES = ['contentCopy'] as const;

const OPS_NAMESPACES = ['ops', 'admin'] as const;

type CoreNamespace =
    | (typeof DM_NAMESPACES)[number]
    | (typeof OPS_NAMESPACES)[number]
    | (typeof SITE_NAMESPACES)[number]
    | (typeof CAMPAIGN_NAMESPACES)[number]
    | (typeof BATTLE_NAMESPACES)[number]
    | (typeof BATTLE_PLAN_NAMESPACES)[number];

export const CORE_NAMESPACES: readonly CoreNamespace[] = [
    ...new Set<CoreNamespace>([
        ...SITE_NAMESPACES,
        ...CAMPAIGN_NAMESPACES,
        ...BATTLE_NAMESPACES,
        ...BATTLE_PLAN_NAMESPACES,
        ...DM_NAMESPACES,
        ...OPS_NAMESPACES,
    ]),
];
