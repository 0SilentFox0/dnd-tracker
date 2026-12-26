import type { AbilityKey } from '@/lib/constants/abilities';
import type { WhatsNewEntry } from '@/lib/onboarding/types';
import type { ReadyMechanicId } from '@/lib/utils/rules/mechanics/ready/ids';
import type { ReadyScaleId } from '@/lib/utils/rules/scales/ready/ids';
import { i18nNamespaces } from '@/lib/utils/rules/systems/i18n-namespaces';
// <systems:generated>
import { ARTIFACTSETS_META } from '@/systems/artifactsets/meta';
import { D20_META } from '@/systems/d20/meta';
import { DEATHSAVES_META } from '@/systems/deathsaves/meta';
import { DND5E_META } from '@/systems/dnd5e/meta';
import { HEROSCALING_META } from '@/systems/heroscaling/meta';
import { HOMM_META } from '@/systems/homm/meta';
import { INSPIRATION_META } from '@/systems/inspiration/meta';
import { LAIR_META } from '@/systems/lair/meta';
import { MORALE_META } from '@/systems/morale/meta';
import { OFFHAND_META } from '@/systems/offhand/meta';
import { OPPORTUNITY_META } from '@/systems/opportunity/meta';
import { SKILLTREES_META } from '@/systems/skilltrees/meta';
import { WFRP_META } from '@/systems/wfrp/meta';
import { WFRPCAREERS_META } from '@/systems/wfrpcareers/meta';
import { WFRPCORRUPTION_META } from '@/systems/wfrpcorruption/meta';
import { WFRPCREATION_META } from '@/systems/wfrpcreation/meta';
import { WFRPDOWNTIME_META } from '@/systems/wfrpdowntime/meta';
import { WFRPMAGIC_META } from '@/systems/wfrpmagic/meta';
import { WFRPPSYCHOLOGY_META } from '@/systems/wfrppsychology/meta';
// </systems:generated>

export type SystemPageScope =
    | 'character'
    | 'dashboard'
    | 'dmCharacters'
    | 'dmCharacter'
    | 'dmRules'
    | 'dmSpells'
    | 'draft';

export type PackKey =
    | 'campaigns'
    | 'dashboard'
    | 'rules'
    | 'rulesBuilder'
    | 'characterSheet'
    | 'abilityDisplay'
    | 'abilityEditor'
    | 'spellForm'
    | 'contentLibrary'
    | 'contentTransfer'
    | 'story'
    | 'mapStamps'
    | 'terrain'
    | 'terrainEntry'
    | 'showEditor'
    | 'scenarioDesk'
    | 'worldLocation'
    | 'worldEditor'
    | 'richPage'
    | 'characterQuiz'
    | 'battle'
    | 'battlePlan'
    | 'battleInterface'
    | 'worldInterface'
    | 'ai'
    | 'units'
    | 'reference'
    | 'scenarioTexts'
    | 'session'
    | 'rest';

export interface SystemI18n {
    /** Namespaces the module adds to a core namespace pack; a route loads them when it loads the pack */
    packs?: Partial<Record<PackKey, readonly string[]>>;
    /** Namespace -> core namespace it is merged into at load time, so module-owned labels share the core key paths without shipping with every route */
    merge?: Readonly<Record<string, string>>;
    /** Texts of the module's rules-form sections: loaded on the rules page for every installed module, because the wizard lists sections of modules that are still off */
    rules?: readonly string[];
    /** Scopes with the module's stored battle-log texts: loaded for every installed module so old logs render with the module off */
    log?: readonly string[];
    /** Namespaces only the server translates (API error texts); no route ships them to the browser */
    server?: readonly string[];
    /** Stored log/reject keys from before the texts moved into `log` scopes, old key -> current key (a key ending in `.` is a prefix); the translator resolves them */
    legacyKeys?: Readonly<Record<string, string>>;
    pages?: Partial<Record<SystemPageScope, readonly string[]>>;
    budgetKb?: {
        packs?: Partial<Record<PackKey, number>>;
        pages?: Partial<Record<SystemPageScope, number>>;
    };
}

export type SystemKind = 'base' | 'addon' | 'preset';

/** What a module already does that a built mechanic could do twice */
export type MechanicTag = 'extraTurn' | 'strikeBack';

/** English prompt fragments that name the game world to a generator; see `aiSettingOf` */
export interface AiSetting {
    /** Follows "a player of" or "the dungeon master of" */
    campaign: string;
    /** Opens an image prompt, before the hero's name */
    portrait: string;
}

/** A table a module adds to template bundles and source sync; module tables sit between `spells` and `artifacts`, by `order` */
export interface ContentTableMeta {
    key: string;
    /** Prisma model name */
    model: string;
    /** Prisma client delegate */
    delegate: string;
    /** Content kind slug when it differs from `key` */
    kind?: string;
    order: number;
    /** Reference kind detached from `detachRefs` when a row of this table is removed */
    detach?: string;
    /** JSON columns that hold ability effects, searched for the use of a custom condition */
    effectColumns?: readonly string[];
    /** A source update of a row replaces character progress that depends on it */
    erasesProgress?: true;
}

/** `model.column` holds the id of a row of reference kind `kind`; it is nulled (or the row deleted) when that row goes */
export interface DetachRefMeta {
    kind: string;
    model: string;
    column: string;
    cascade?: true;
    /** The model has no campaign column; rows are scoped through their `character` */
    viaCharacter?: true;
}

/** `model.column` is a foreign key to the bundle table `table` of the module, which the Prisma schema does not declare as a relation */
export interface ColumnRefMeta {
    model: string;
    column: string;
    table: string;
}

export interface VocabShapes {
    /** Skill keys stored in heroes, classes, backgrounds and choices, in the order the sheet lists them */
    skills: { id: string; ability: AbilityKey };
    /** Values the `cr` column may hold; `id` is how the rating is written */
    unitRatings: { id: string; value: number };
    abilitySources: { id: string; itemLike?: true; table?: string };
    abilityStats: {
        id: string;
        baked?: true;
        timed?: true;
        capped?: true;
        defaultValue?: number;
        needsDuration?: true;
        areaOk?: true;
        numericOnly?: true;
        fearBlock?: true;
        dynamic?: true;
    };
    /** A word of abilities and spells that means nothing in a base without saving throws or spell slots */
    ruleNeeds: { id: string; needs: 'saves' | 'slots' };
    /** Numeric limits of an ability only the rules of the owner can spend */
    abilityLimits: { id: string; needsActionTrigger?: true };
    abilityLimitFlags: {
        id: string;
        clears?: readonly string[];
        needsActionTrigger?: true;
    };
    actionTypes: {
        id: string;
        counter?: true;
        serverLabel?: true;
        fx?: 'attack';
        logged?: true;
        blockFlag?: string;
        label?: { title: string; noun: string; result: string };
    };
    legendaryKinds: {
        id: string;
        lair?: true;
        log?: { use: string; run: string };
    };
    rollKinds: { id: string; after: string };
    combatStats: {
        id: string;
        hidden?: true;
        neutral?: number;
        /** Keys of old snapshots that players still read, although the type no longer has them */
        legacyPublic?: readonly string[];
    };
    /** Module-owned keys of `battleData`; without `hidden` players see them on every participant */
    battleDataFields: { id: string; hidden?: true };
    logFields: { id: string; code: string; prefix?: string };
    /** A text of the log with exact numbers (`hide`) a player may not know; `lib/utils/battle/view/redaction/log-secrets.ts` */
    logSecrets: {
        id: string;
        hide: readonly string[];
        /**
         * Whose the numbers are: of the one a param names, of the targets of the entry, or, for a DC, of whoever stands
         * against the one who rolls (null: the actor). A part of a line sees the params of the line around it.
         */
        whose: { named: string } | { against: string | null } | 'targets';
        /** The text without them, else they turn into `?` */
        as?: string;
    };
    equipSlots: { id: string; weapon?: true; needsLight?: true };
    /** `id` is the old name of an attack request field; open tabs still send it and stored requests keep it */
    attackFields: { id: string; field: 'secondary' | 'rerollToken' | 'riders' };
    characterLogTypes: { id: string; toggle?: true };
    unitImportFields: { id: string; type: 'int' };
    /** A word of the compendium files of a base: with `group` it is a category of the file, listed under it; with `ref` a reference to it binds to that content kind */
    compendiumKinds: { id: string; group?: string; ref?: string };
    /** Kinds of a feat or talent; the editor offers them, `feats.types.<id>` names them */
    featTypes: { id: string };
}

export type VocabKind = keyof VocabShapes;

export type SystemVocab = {
    [K in VocabKind]?: readonly VocabShapes[K][];
};

/** Stored names of a module that a ready scale replaces */
export interface LegacyScaleNames {
    /** `modifyStat` stat */
    stat: string;
    /** Effect kind with a signed `delta` */
    change: string;
    /** Formula variable */
    variable: string;
    /** Trigger event fired by the check */
    trigger: string;
    flags: Readonly<
        Record<string, 'scaleFloor' | 'scaleIgnore' | 'scaleChance'>
    >;
    /** The own value of a hero or creature in `characteristics` */
    storedPath: readonly string[];
}

export interface ScaleTakeover {
    scale: ReadyScaleId;
    /** Where the stored rules keep the largest value: the scale runs from minus it to it */
    bound: readonly string[];
    names: LegacyScaleNames;
    /** Fields of a rolled and not yet applied check in the module's scene entry `pending` */
    pendingCheck: { result: string; extra: string; skip: string };
}

export interface SystemMeta {
    module: string;
    /** Absent means "base" until every folder declares it */
    kind?: SystemKind;
    keys: readonly string[];
    /** Extra spellings the surface scanner looks for (camelCase words the id cannot show) */
    aliases?: readonly string[];
    preset?: {
        base: string;
        modules: readonly string[];
        /** Damage by the percent model instead of the canon of the base: resistances add up, damage of abilities is not resisted, cover does not help against effects */
        percentDamage?: true;
        /** Ready mechanics a campaign of the preset starts with */
        mechanics?: readonly ReadyMechanicId[];
    };
    /** Ready mechanics a campaign on this base can switch on */
    offers?: readonly ReadyMechanicId[];
    requires?: readonly string[];
    conflicts?: readonly string[];
    claims?: readonly string[];
    after?: readonly string[];
    /** Cut out of the base it requires: on unless the campaign lists `-<module>` */
    builtin?: true;
    /** `setup`: a switch in a campaign with characters asks for confirmation; `fixed`: a builtin module without a switch */
    toggle?: 'free' | 'setup' | 'fixed';
    /** The base whose d20 rules back the spell-preview sandbox */
    previewSandbox?: true;
    /** The preset used where no rules exist yet (previews, battle setup before the campaign loads) */
    fallback?: true;
    /** Cell scale of a base; read by `cellFeetOf` without touching the registry */
    distance?: { unit: 'ft' | 'yd'; perCell: number };
    tokens?: readonly string[];
    /** Rule words the core must not use, every base names its own; a phrase is written with spaces and matches every spelling (ratchet system-vocab) */
    vocabTokens?: readonly string[];
    i18n: SystemI18n;
    /** Read by the conflict check of built mechanics */
    provides?: readonly MechanicTag[];
    /** `section.item` of the rule whose `false` silences the module */
    switchedBy?: string;
    /** The ready scale that does what this module does */
    scaleTakeover?: ScaleTakeover;
    /** World of the AI prompts; absent means a neutral fantasy one */
    aiSetting?: AiSetting;
    whatsNew?: readonly WhatsNewEntry[];
    dmSections?: readonly string[];
    contentKinds?: readonly string[];
    /** Names of records in content rows whose keys are content ids, renamed with them in a copy */
    idKeyedRecords?: readonly string[];
    contentTables?: readonly ContentTableMeta[];
    detachRefs?: readonly DetachRefMeta[];
    columnRefs?: readonly ColumnRefMeta[];
    /** Stored strings the module owns (ability sources, log keys, slots, ...); the core reads them through `moduleVocab` from every installed module */
    vocab?: SystemVocab;
    /** Core stats of `modifyStat` that change nothing in this base; the ability editor does not offer them */
    omitsStats?: readonly string[];
    /** Content kind -> kinds whose lists an import of it invalidates */
    importLinks?: Readonly<Record<string, readonly string[]>>;
    /** Core domain -> first key parts of the module's queries its change makes stale; such a query has the key `[root, campaignId, …]` */
    staleQueries?: Readonly<Record<string, readonly string[]>>;
    /** `hashJson` of `characteristics` values the system treats as empty besides null / {} */
    emptyCharacteristicsHashes?: readonly string[];
    /** Row columns the system stores inside `characteristics` (a key, or a path such as `ext.<module>.<key>`); the content hash folds them back so legacy and migrated rows hash alike */
    characteristicsColumns?: readonly (
        | string
        | { column: string; path: readonly string[] }
    )[];
    /** `battle_participants` columns that mirror a value of the participant slot; `path` starts inside `slot.data` */
    participantColumns?: readonly {
        column: string;
        sqlType: 'int';
        path: readonly string[];
    }[];
}

export const SYSTEM_META = [
    // <systems:generated>
    ARTIFACTSETS_META,
    D20_META,
    DEATHSAVES_META,
    DND5E_META,
    HEROSCALING_META,
    HOMM_META,
    INSPIRATION_META,
    LAIR_META,
    MORALE_META,
    OFFHAND_META,
    OPPORTUNITY_META,
    SKILLTREES_META,
    WFRP_META,
    WFRPCAREERS_META,
    WFRPCORRUPTION_META,
    WFRPCREATION_META,
    WFRPDOWNTIME_META,
    WFRPMAGIC_META,
    WFRPPSYCHOLOGY_META,
    // </systems:generated>
] as const satisfies readonly SystemMeta[];

type NamespacesIn<T> = T extends readonly (infer U)[]
    ? U
    : T extends object
      ? NamespacesIn<T[keyof T]>
      : never;

export type SystemNamespace = NamespacesIn<
    (typeof SYSTEM_META)[number]['i18n']
>;

export const RULE_SYSTEM_KEYS: readonly string[] = (
    SYSTEM_META as readonly SystemMeta[]
).flatMap((m) => m.keys);

export const isRuleSystemKey = (k: unknown): k is string =>
    typeof k === 'string' && RULE_SYSTEM_KEYS.includes(k);

export const metaOf = (key: string): SystemMeta | undefined =>
    (SYSTEM_META as readonly SystemMeta[]).find((m) => m.keys.includes(key));

/** [module namespace, core namespace] pairs, deduped */
export const MERGES: readonly (readonly [string, string])[] = [
    ...new Map(
        (SYSTEM_META as readonly SystemMeta[]).flatMap(({ i18n }) =>
            Object.entries(i18n.merge ?? {})
        )
    ),
];

/** Module namespaces merged into `target` when it is loaded */
export const mergedInto = (target: string): readonly string[] =>
    MERGES.filter(([, to]) => to === target).map(([ns]) => ns);

export const systemNamespaces = (): readonly string[] => [
    ...new Set(
        (SYSTEM_META as readonly SystemMeta[]).flatMap(({ i18n }) =>
            i18nNamespaces(i18n)
        )
    ),
];
