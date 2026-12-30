import { BATTLE_NAMESPACES, BATTLE_PLAN_NAMESPACES } from './core-namespaces';
import {
    GRAPH_DROP,
    MAP_EDITOR_DROP,
    MAPS_DROP,
    MUSIC_DROP,
} from './route-drops';
import {
    logScope,
    rulesFormScope,
    systemPackScope,
    systemScope,
    type SystemScopeInput,
    type SystemScopeSlot,
} from './system-scope';

import type { Namespace } from '@/lib/i18n/config';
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

/** uk gzip budget (KB) of the base alone; routes and system packs have their own. 20.6: the shared save-and-leave dialog texts */
export const CAMPAIGN_BASE_LIMIT_KB = 20.6;

export const PACKS = {
    campaigns: ['campaigns'],
    dashboard: ['dashboard', 'campaigns'],
    rules: ['rules'],
    rulesBuilder: ['rulesBuilder'],
    rulesShare: ['rulesShare'],
    ruleBook: ['ruleBook'],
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
    abilityEditor: ['abilityEditor', 'spellEditor'],
    spellForm: ['editors'],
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
    terrainEntry: ['terrainEntry'],
    showEditor: ['showEditor'],
    scenarioDesk: ['scenarioDesk'],
    worldLocation: ['worldLocation'],
    worldEditor: ['worldEditor'],
    richPage: ['richPage'],
    characterQuiz: ['characterQuiz', 'heroStory', 'heroColours'],
    heroColours: ['heroColours'],
    battle: [...BATTLE_NAMESPACES, 'maps', 'tileLabels', 'music'],
    battlePlan: [...BATTLE_PLAN_NAMESPACES],
    battleInterface: ['battleInterface', 'interfaceEditor'],
    worldInterface: ['worldInterface'],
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

const SPELL_UNREAD: readonly Namespace[] = [...FORM_UNREAD, 'choices'];

const SPELL_FORM = [
    'contentLibrary',
    'abilityDisplay',
    'abilityEditor',
    'spellForm',
    'characterSheet',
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
        'battleInterface',
    ],
    '[id]/journal': ['story'],
    '[id]/world': ['story', 'worldLocation', 'richPage', 'worldInterface'],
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
    '[id]/dm/races': [...CONTENT_EDIT, 'heroColours'],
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
    '[id]/dm/maps/[mapId]': [
        'story',
        'battle',
        'abilityDisplay',
        'mapStamps',
        'terrain',
        'terrainEntry',
    ],
    '[id]/dm/scenario': [...STORY_DASHBOARD, 'ai', 'scenarioDesk'],
    '[id]/dm/graph': STORY_DASHBOARD,
    '[id]/dm/show': [...STORY, 'showEditor'],
    '[id]/dm/sessions/[sessionId]': ['session', 'rest'],
    '[id]/dm/world': [
        ...STORY,
        'worldLocation',
        'worldEditor',
        'richPage',
        'terrain',
        'mapStamps',
        'worldInterface',
    ],
    '[id]/dm/world/interface': [
        'battleInterface',
        'worldInterface',
        'story',
        'worldEditor',
    ],
    '[id]/dm/music': STORY,
    '[id]/dm/ai': ['ai'],
    '[id]/dm/assistant': ['ai'],
    '[id]/dm/interface': [
        'battleInterface',
        'battle',
        'abilityDisplay',
        'characterSheet',
    ],
    '[id]/rules': ['ruleBook'],
    '[id]/dm/rules': [
        'rules',
        'rulesBuilder',
        'rulesShare',
        'abilityDisplay',
        'abilityEditor',
        'characterSheet',
    ],
    '[id]/dm/print': [...CONSERVATIVE, 'reference'],
    '[id]/dm/system': [...CONSERVATIVE, 'reference'],
} as const satisfies Record<string, readonly PackKey[]>;

export type RouteKey = keyof typeof ROUTE_SCOPES;

/** A system's UnitStatsFields slot reads characterProfile through the sheet line keys */
const UNIT_DROP: readonly Namespace[] = FORM_UNREAD.filter(
    (ns) => ns !== 'characterProfile'
);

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

const CLASSES_DROP = ['classes'] as const satisfies readonly Namespace[];

const ROUTE_CORE_DROP: Partial<Record<RouteKey, readonly Namespace[]>> = {
    // the live battle reads only the block names; the editor texts stay out
    '[id]/battles': ['interfaceEditor'],
    '[id]/character/draft': PACKS.contentTransfer,
    '[id]/character/new': PACKS.contentTransfer,
    '[id]/character/edit': PACKS.contentTransfer,
    '[id]/dm/characters': PACKS.contentTransfer,
    '[id]/dm/characters/[characterId]': PACKS.contentTransfer,
    '[id]/dm/spells': SPELL_LIST_DROP,
    '[id]/dm/spells/[spellId]': SPELL_VIEW_DROP,
    '[id]/dm/spell-groups/[groupId]': SPELL_GROUP_EDIT_DROP,
    '[id]/dm/units': [
        ...UNIT_LIST_DROP,
        'abilityText',
        'battleCommon',
        'battleTerms',
    ],
    '[id]/dm/units/[unitId]': UNIT_VIEW_DROP,
    '[id]/dm/spells/[spellId]/edit': SPELL_UNREAD,
    '[id]/dm/spells/new': SPELL_UNREAD,
    '[id]/dm/races': ['classes', 'skills'],
    '[id]/dm/races/[raceId]': CLASSES_DROP,
    '[id]/dm/feats': CLASSES_DROP,
    '[id]/dm/feats/[featId]': CLASSES_DROP,
    '[id]/dm/backgrounds': CLASSES_DROP,
    '[id]/dm/backgrounds/[backgroundId]': CLASSES_DROP,
    '[id]/dm/artifacts': CLASSES_DROP,
    '[id]/dm/artifacts/[artifactId]': CLASSES_DROP,
    '[id]/dm/artifacts/new': CLASSES_DROP,
    // the block previews reach the system's battle slot, which reads only spells and characterProfile of the sheet
    '[id]/dm/interface': [
        'music',
        ...PACKS.characterSheet.filter(
            (ns) => ns !== 'spells' && ns !== 'characterProfile'
        ),
    ],
    '[id]/dm/rules': [...FORM_UNREAD, 'choices'],
    '[id]/dm/world/interface': PACKS.story.filter((ns) => ns !== 'world'),
    '[id]/dm/graph': GRAPH_DROP,
    '[id]/dm/maps': MAPS_DROP,
    '[id]/dm/maps/[mapId]': MAP_EDITOR_DROP,
    '[id]/dm/music': MUSIC_DROP,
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
