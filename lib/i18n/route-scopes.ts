import type { Namespace } from './config';
import { BATTLE_NAMESPACES, BATTLE_PLAN_NAMESPACES } from './core-namespaces';
import {
    logScope,
    rulesFormScope,
    systemPackScope,
    systemScope,
    type SystemScopeInput,
    type SystemScopeSlot,
} from './system-scope';

import type { PackKey } from '@/lib/utils/rules/systems/meta';

export const CAMPAIGN_BASE = [
    'common',
    'validation',
    'gameTerms',
    'inventory',
    'onboarding',
    'soundboard',
    'abilities',
    'call',
] as const satisfies readonly Namespace[];

/** uk gzip budget (KB) of the base alone; routes and system packs have their own */
export const CAMPAIGN_BASE_LIMIT_KB = 19.65;

export const PACKS = {
    campaigns: ['campaigns'],
    dashboard: ['dashboard', 'campaigns'],
    rules: ['rules'],
    rulesBuilder: ['rulesBuilder'],
    characterSheet: [
        'characters',
        'characterProfile',
        'rest',
        'races',
        'classes',
        'feats',
        'backgrounds',
        'skills',
        'artifacts',
        'choices',
        'spells',
        'spellEditor',
    ],
    abilityDisplay: [
        'abilityRegistry',
        'abilityText',
        'battleTerms',
        'battleCommon',
    ],
    abilityEditor: ['abilityEditor', 'spellEditor', 'editors'],
    contentLibrary: [
        'spells',
        'races',
        'classes',
        'feats',
        'backgrounds',
        'skills',
        'artifacts',
        'choices',
        'compendium',
        'contentImport',
        'contentCopy',
    ],
    contentTransfer: ['compendium', 'contentImport', 'contentCopy'],
    story: [
        'scenario',
        'scenarioGraph',
        'show',
        'acquaintances',
        'world',
        'music',
        'maps',
        'tileLabels',
        'quests',
        'rest',
        'contentCopy',
    ],
    mapStamps: ['mapStamps'],
    terrain: ['terrain'],
    showEditor: ['showEditor'],
    scenarioDesk: ['scenarioDesk'],
    worldLocation: ['worldLocation'],
    richPage: ['richPage'],
    characterQuiz: ['characterQuiz'],
    battle: [...BATTLE_NAMESPACES, 'maps', 'tileLabels', 'music'],
    battlePlan: [...BATTLE_PLAN_NAMESPACES],
    ai: ['ai'],
    units: ['units'],
    reference: ['reference'],
    scenarioTexts: ['scenario'],
    session: ['session'],
    rest: ['rest'],
} as const satisfies Record<PackKey, readonly Namespace[]>;

const EDITOR = ['abilityDisplay', 'abilityEditor', 'characterSheet'] as const;

const CONTENT_LIST = ['contentLibrary', 'abilityDisplay'] as const;

const CONTENT_EDIT = [
    ...CONTENT_LIST,
    'abilityEditor',
    'characterSheet',
] as const;

const CONSERVATIVE = [
    'characterSheet',
    'abilityDisplay',
    'abilityEditor',
    'contentLibrary',
] as const;

/** Edit/new form routes carry these packs for the system namespaces, but the core namespaces below have no reader in their subtree (audited) */
const FORM_UNREAD = [
    'characterProfile',
    'rest',
    'races',
    'classes',
    'feats',
    'backgrounds',
    'skills',
    'artifacts',
    'contentImport',
    'contentCopy',
] as const satisfies readonly Namespace[];

const SPELL_FORM = [
    'contentLibrary',
    ...EDITOR,
    'richPage',
    'scenarioTexts',
] as const;

const UNIT_FORM = [
    'units',
    'contentLibrary',
    ...EDITOR,
    'richPage',
    'scenarioTexts',
] as const;

const STORY = ['story'] as const;

const STORY_DASHBOARD = ['story', 'dashboard'] as const;

const SYSTEM_SECTION = [
    'characterSheet',
    'abilityDisplay',
    'abilityEditor',
    'contentTransfer',
] as const;

export const ROUTE_SCOPES = {
    list: ['campaigns'],
    new: ['campaigns'],
    '[id]': ['dashboard', 'rules', 'session'],
    '[id]/character': ['characterSheet', 'abilityDisplay', 'rules'],
    '[id]/character/draft': [
        'characterSheet',
        'contentLibrary',
        'characterQuiz',
    ],
    '[id]/character/new': ['characterSheet', 'contentLibrary', 'characterQuiz'],
    '[id]/character/edit': ['characterSheet', 'contentLibrary'],
    '[id]/battles': [
        'battle',
        'battlePlan',
        'abilityDisplay',
        'characterSheet',
        'rules',
        'mapStamps',
    ],
    '[id]/journal': ['story'],
    '[id]/world': ['story', 'worldLocation', 'richPage'],
    '[id]/show': ['story'],
    '[id]/acquaintances': ['story'],
    '[id]/dm/spells': CONTENT_LIST,
    '[id]/dm/spells/[spellId]': [
        ...CONTENT_LIST,
        'characterSheet',
        'richPage',
        'scenarioTexts',
    ],
    '[id]/dm/spells/[spellId]/edit': SPELL_FORM,
    '[id]/dm/spells/new': SPELL_FORM,
    '[id]/dm/spell-groups': CONTENT_LIST,
    '[id]/dm/spell-groups/[groupId]': CONTENT_LIST,
    '[id]/dm/races': CONTENT_EDIT,
    '[id]/dm/races/[raceId]': EDITOR,
    '[id]/dm/classes': [...SYSTEM_SECTION, 'reference'],
    '[id]/dm/classes/[classId]': [...CONTENT_EDIT, 'reference'],
    '[id]/dm/feats': CONTENT_LIST,
    '[id]/dm/feats/[featId]': EDITOR,
    '[id]/dm/backgrounds': SYSTEM_SECTION,
    '[id]/dm/backgrounds/[backgroundId]': CONTENT_EDIT,
    '[id]/dm/artifacts': CONTENT_LIST,
    '[id]/dm/artifacts/[artifactId]': EDITOR,
    '[id]/dm/artifacts/new': EDITOR,
    '[id]/dm/compendium': CONTENT_LIST,
    '[id]/dm/characters': [
        'characterSheet',
        'abilityDisplay',
        'contentLibrary',
    ],
    '[id]/dm/characters/new': ['characterQuiz'],
    '[id]/dm/characters/[characterId]': [
        'characterSheet',
        'abilityDisplay',
        'contentLibrary',
    ],
    '[id]/dm/units': ['units', ...CONTENT_LIST],
    '[id]/dm/units/new': UNIT_FORM,
    '[id]/dm/units/[unitId]': [
        'units',
        ...CONTENT_LIST,
        'characterSheet',
        'richPage',
        'scenarioTexts',
    ],
    '[id]/dm/units/[unitId]/edit': UNIT_FORM,
    '[id]/dm/battles': ['battle', 'battlePlan', 'abilityDisplay', 'mapStamps'],
    '[id]/dm/maps': ['story'],
    '[id]/dm/maps/[mapId]': ['story', 'battle', 'abilityDisplay', 'mapStamps'],
    '[id]/dm/scenario': [...STORY_DASHBOARD, 'ai', 'scenarioDesk'],
    '[id]/dm/graph': STORY_DASHBOARD,
    '[id]/dm/show': [...STORY, 'showEditor'],
    '[id]/dm/sessions/[sessionId]': ['session', 'rest'],
    '[id]/dm/world': [
        ...STORY,
        'worldLocation',
        'richPage',
        'terrain',
        'mapStamps',
    ],
    '[id]/dm/music': STORY,
    '[id]/dm/ai': ['ai'],
    '[id]/dm/assistant': ['ai'],
    '[id]/dm/rules': ['rules', 'rulesBuilder', 'abilityDisplay'],
    '[id]/dm/print': [...CONSERVATIVE, 'reference'],
    '[id]/dm/system': [...CONSERVATIVE, 'reference'],
} as const satisfies Record<string, readonly PackKey[]>;

export type RouteKey = keyof typeof ROUTE_SCOPES;

/** A system's UnitStatsFields slot reads characterProfile through the sheet line keys */
const UNIT_DROP = [
    ...FORM_UNREAD.filter((ns) => ns !== 'characterProfile'),
    'editors',
] as const satisfies readonly Namespace[];

/** Core namespaces left out of a route's packs (system namespaces of those packs still load) */
const SPELL_LIST_DROP = [
    'races',
    'feats',
    'backgrounds',
    'skills',
    'artifacts',
    'classes',
    'choices',
    ...PACKS.abilityDisplay,
] as const satisfies readonly Namespace[];

const SPELL_VIEW_DROP = [
    ...FORM_UNREAD,
    'choices',
    'characters',
] as const satisfies readonly Namespace[];

const UNIT_LIST_DROP = [
    'races',
    'feats',
    'backgrounds',
    'skills',
    'artifacts',
    'choices',
    'spells',
    'classes',
] as const satisfies readonly Namespace[];

const UNIT_VIEW_DROP = [
    ...UNIT_LIST_DROP,
    'rest',
    'contentImport',
    'contentCopy',
    'characters',
    'characterProfile',
    'spellEditor',
] as const satisfies readonly Namespace[];

const SPELL_GROUP_EDIT_DROP = [
    'races',
    'classes',
    'feats',
    'backgrounds',
    'skills',
    'artifacts',
    'choices',
    'compendium',
    'contentImport',
    'contentCopy',
    ...PACKS.abilityDisplay,
] as const satisfies readonly Namespace[];

/** The player hero card reads only the stats/rolls part of the sheet pack */
const HERO_CARD_KEEP: readonly Namespace[] = [
    'characterProfile',
    'rest',
    'skills',
];

const HERO_CARD_DROP = (PACKS.characterSheet as readonly Namespace[]).filter(
    (ns) => !HERO_CARD_KEEP.includes(ns)
);

const CONTENT_TRANSFER_DROP = [
    'contentImport',
    'contentCopy',
] as const satisfies readonly Namespace[];

const CLASSES_DROP = ['classes'] as const satisfies readonly Namespace[];

const ROUTE_CORE_DROP: Partial<Record<RouteKey, readonly Namespace[]>> = {
    '[id]/character/draft': CONTENT_TRANSFER_DROP,
    '[id]/character/new': CONTENT_TRANSFER_DROP,
    '[id]/character/edit': CONTENT_TRANSFER_DROP,
    '[id]/dm/characters': CONTENT_TRANSFER_DROP,
    '[id]/dm/characters/[characterId]': CONTENT_TRANSFER_DROP,
    '[id]/dm/spells': SPELL_LIST_DROP,
    '[id]/dm/spells/[spellId]': SPELL_VIEW_DROP,
    '[id]/dm/spell-groups/[groupId]': SPELL_GROUP_EDIT_DROP,
    '[id]/dm/units': UNIT_LIST_DROP,
    '[id]/dm/units/[unitId]': UNIT_VIEW_DROP,
    '[id]/dm/spells/[spellId]/edit': FORM_UNREAD,
    '[id]/dm/spells/new': FORM_UNREAD,
    '[id]/dm/races': ['classes', 'skills'],
    '[id]/dm/races/[raceId]': CLASSES_DROP,
    '[id]/dm/feats': CLASSES_DROP,
    '[id]/dm/feats/[featId]': CLASSES_DROP,
    '[id]/dm/backgrounds': CLASSES_DROP,
    '[id]/dm/backgrounds/[backgroundId]': CLASSES_DROP,
    '[id]/dm/artifacts': CLASSES_DROP,
    '[id]/dm/artifacts/[artifactId]': CLASSES_DROP,
    '[id]/dm/artifacts/new': CLASSES_DROP,
    '[id]/dm/rules': ['abilityText'],
    '[id]/dm/units/[unitId]/edit': UNIT_DROP,
    '[id]/dm/units/new': UNIT_DROP,
};

const ROUTE_SYSTEM_PAGE: Partial<Record<RouteKey, SystemScopeSlot>> = {
    '[id]/character': 'character',
    '[id]/character/draft': 'draft',
    '[id]/character/new': 'draft',
    '[id]/dm/characters/new': 'draft',
    '[id]/dm/characters/[characterId]': 'dmCharacter',
    '[id]/dm/characters': 'dmCharacters',
    '[id]/dm/rules': 'dmRules',
    '[id]/dm/spells/new': 'dmSpells',
    '[id]/dm/spells/[spellId]/edit': 'dmSpells',
};

export { systemPackScope };

export function routeNamespaces(
    route: RouteKey,
    system: SystemScopeInput | null
): readonly Namespace[] {
    const packs: readonly PackKey[] = ROUTE_SCOPES[route];

    const page = ROUTE_SYSTEM_PAGE[route];

    const drop = new Set<Namespace>(ROUTE_CORE_DROP[route]);

    return [
        ...new Set<Namespace>([
            ...packs
                .flatMap((pack) => PACKS[pack] as readonly Namespace[])
                .filter((ns) => !drop.has(ns)),
            ...packs.flatMap((pack) => systemPackScope(system, pack)),
            ...(packs.includes('battle') ? logScope(system) : []),
            ...(page ? systemScope(system, page) : []),
            ...(route === '[id]/dm/rules' ? rulesFormScope() : []),
        ]),
    ];
}

interface RoleScopeConfig {
    packs: readonly PackKey[];
    drop: readonly Namespace[];
    systemPage?: SystemScopeSlot;
}

export const ROLE_SCOPES = {
    '[id]': {
        player: {
            packs: ['characterSheet', 'abilityDisplay'],
            drop: HERO_CARD_DROP,
            systemPage: 'dashboard',
        },
    },
} as const satisfies Partial<Record<RouteKey, Record<string, RoleScopeConfig>>>;

export type RoleScopeRoute = keyof typeof ROLE_SCOPES;

export type RoleOf<R extends RoleScopeRoute> = keyof (typeof ROLE_SCOPES)[R];

/** Namespaces a role adds on top of its route scope */
export function roleNamespaces<R extends RoleScopeRoute>(
    route: R,
    role: RoleOf<R>,
    system: SystemScopeInput | null
): readonly Namespace[] {
    const scope = (ROLE_SCOPES[route] as Record<string, RoleScopeConfig>)[
        role as string
    ];

    const drop = new Set<Namespace>(scope.drop);

    const have = new Set<Namespace>(routeNamespaces(route, system));

    return [
        ...new Set<Namespace>([
            ...scope.packs
                .flatMap((pack) => PACKS[pack] as readonly Namespace[])
                .filter((ns) => !drop.has(ns)),
            ...scope.packs.flatMap((pack) => systemPackScope(system, pack)),
            ...(scope.systemPage ? systemScope(system, scope.systemPage) : []),
        ]),
    ].filter((ns) => !have.has(ns));
}
