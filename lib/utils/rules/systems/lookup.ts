import {
    composition,
    moduleCatalog,
    PRESETS,
    type SystemSelection,
} from './catalog';
import { RULE_SYSTEM_KEYS } from './meta';
import type {
    LevelResetPart,
    ResolvedRuleSystem,
    RuleSystemDefinition,
} from './types';

import { type Coin, COIN_VALUE } from '@/lib/constants/characters/inventory';
import { noMagic } from '@/lib/utils/battle/spell/none';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { composeSystem } from '@/lib/utils/rules/systems/composition/compose';
import { type ModuleEntry, resolveSystem } from '@/lib/utils/rules/systems/composition/resolve';

type Entries = Readonly<Record<string, ModuleEntry<RuleSystemDefinition>>>;

export class SystemNotInstalledError extends Error {
    constructor(readonly key: string) {
        super(`Rule system is not installed: ${key}`);
        this.name = 'SystemNotInstalledError';
    }
}

let installed: Entries | undefined;

let systemCache = new Map<string, ResolvedRuleSystem>();

let table: Record<string, ResolvedRuleSystem> | undefined;

let levelResets: readonly LevelResetPart[] | undefined;

let conditionKeys: readonly string[] | undefined;

let limitsDeclared: boolean | undefined;

type Restack = NonNullable<ResolvedRuleSystem['conditionSet']['restack']>;

let conditionRestacks: readonly Restack[] | undefined;

export function installModules(entries: Entries): void {
    if (
        installed &&
        Object.entries(entries).every(([id, e]) => installed?.[id] === e)
    )
        return;

    installed = installed ? { ...installed, ...entries } : entries;
    systemCache = new Map();
    table = undefined;
    levelResets = undefined;
    conditionKeys = undefined;
    conditionRestacks = undefined;
    limitsDeclared = undefined;
}

export function isInstalled(system: SystemSelection): boolean {
    if (!installed) return false;

    const { base, modules } = composition(system);

    const entries = installed;

    return [base, ...modules].every((id) => Object.hasOwn(entries, id));
}

const withKey = (
    definition: RuleSystemDefinition,
    key: string
): RuleSystemDefinition =>
    definition.key === key ? definition : { ...definition, key };

const filled = (definition: RuleSystemDefinition): ResolvedRuleSystem =>
    definition.magic
        ? (definition as ResolvedRuleSystem)
        : { ...definition, magic: noMagic };

const resolve = (system: SystemSelection): ResolvedRuleSystem => {
    if (!installed) throw new SystemNotInstalledError(system.key);

    return resolveSystem<RuleSystemDefinition>(system, systemCache, {
        entries: installed,
        compose: (base, addons) =>
            filled(withKey(composeSystem(base, addons), system.key)),
    }) as ResolvedRuleSystem;
};

const registryTable = (): Record<string, ResolvedRuleSystem> =>
    (table ??= Object.fromEntries(
        RULE_SYSTEM_KEYS.filter((key) => isInstalled({ key })).map((key) => [
            key,
            resolve({ key }),
        ])
    ));

/** Reads the installed table on every access, so importing it before an install root has run is safe */
export const RULE_SYSTEM_REGISTRY: Record<string, ResolvedRuleSystem> =
    new Proxy({} as Record<string, ResolvedRuleSystem>, {
        get: (_, prop) => Reflect.get(registryTable(), prop),
        set: (_, prop, value) => Reflect.set(registryTable(), prop, value),
        has: (_, prop) => Reflect.has(registryTable(), prop),
        deleteProperty: (_, prop) =>
            Reflect.deleteProperty(registryTable(), prop),
        ownKeys: () => Reflect.ownKeys(registryTable()),
        getOwnPropertyDescriptor: (_, prop) =>
            Reflect.getOwnPropertyDescriptor(registryTable(), prop),
    });

/** Resets of every module regardless of the campaign composition: column integrity is not a game rule, a level-down must not leave stale data behind a switched-off module */
export function allLevelResets(): readonly LevelResetPart[] {
    levelResets ??= [
        ...new Set(
            Object.entries(PRESETS)
                .filter(([, { modules }]) => modules.length === 0)
                .flatMap(([key, { base }]) => {
                    const addons = moduleCatalog()
                        .addons.filter((a) => a.requires.includes(base))
                        .map((a) => a.id);

                    return (
                        resolve({ key, modules: addons }).progression
                            .levelResets ?? []
                    );
                })
        ),
    ];

    return levelResets;
}

/** Whether some installed base or module moves a limit; without one the default ranges hold in every campaign */
export function anyLimitsDeclared(): boolean {
    const entries = installed ?? {};

    limitsDeclared ??= Object.entries(PRESETS)
        .filter(([key, p]) => !p.modules.length && isInstalled({ key }))
        .some(([key, { base }]) => {
            const modules = moduleCatalog()
                .addons.filter(
                    (a) =>
                        a.requires.includes(base) &&
                        Object.hasOwn(entries, a.id)
                )
                .map((a) => a.id);

            return !!resolve({ key, modules }).limits;
        });

    return limitsDeclared;
}

/** Standard conditions of every installed base: for places with no campaign (template editor, labels). Throws before any install; a partial install yields only the installed bases' keys */
export function allConditionKeys(): readonly string[] {
    if (conditionKeys) return conditionKeys;

    if (!installed) throw new SystemNotInstalledError('*');

    return (conditionKeys = [
        ...new Set(
            RULE_SYSTEM_KEYS.flatMap(
                (key) => ruleSystemByKey(key)?.conditionSet.keys ?? []
            )
        ),
    ]);
}

/** `conditionSet.restack` of every installed base: an effect ends where no campaign rules are at hand. Throws before any install */
export function allConditionRestacks(): readonly Restack[] {
    if (conditionRestacks) return conditionRestacks;

    if (!installed) throw new SystemNotInstalledError('*');

    return (conditionRestacks = [
        ...new Set(
            RULE_SYSTEM_KEYS.flatMap(
                (key) => ruleSystemByKey(key)?.conditionSet.restack ?? []
            )
        ),
    ]);
}

export const ruleSystemOf = (rules: {
    system: SystemSelection;
}): ResolvedRuleSystem => {
    return resolve(rules.system);
};

export const systemKeyOf = (rules: Pick<Ruleset, 'system'>): string =>
    rules.system.key;

export const currencyValueOf = (
    rules: Pick<Ruleset, 'system'>
): Record<Coin, number> => ruleSystemOf(rules).currency?.value ?? COIN_VALUE;

/** Undefined for an unknown key or before an install root has run */
export const ruleSystemByKey = (
    key: string
): ResolvedRuleSystem | undefined =>
    installed && RULE_SYSTEM_KEYS.includes(key) && isInstalled({ key })
        ? resolve({ key })
        : undefined;
