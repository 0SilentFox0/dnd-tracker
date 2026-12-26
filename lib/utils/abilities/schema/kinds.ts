import type { Trigger } from './triggers';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { AttackType, EffectMarker } from '@/lib/constants/battle';
import { MONSTER_SENSE_KEYS } from '@/lib/constants/content/monster';
import type { Effect, StaticEffect } from '@/lib/utils/abilities/schema/effects/effects';
import { DICE_PATTERN } from '@/lib/utils/common/dice';
import {
    moduleVocab,
    type ModuleVocabId,
    type VocabEntry,
} from '@/lib/utils/rules/systems/vocab';

export const DICE_RE = DICE_PATTERN;

// `scale_<id>_chance` is the chance of a scale, so no id may end that way
export const SCALE_ID_RE = /^(?![a-z0-9_]*_chance$)[a-z][a-z0-9_]{0,23}$/;

export const SAVE_SOURCE_TAGS = ['breath', 'concentration'] as const;

export const FORCED_ACTIONS = [
    'approach',
    'flee',
    'drop',
    'prone',
    'halt',
    'wander',
    'attackRandom',
    'normal',
] as const;

export type ForcedActionKind = (typeof FORCED_ACTIONS)[number];

export const RESTRICTED_ACTION_KINDS = [
    'attack1',
    'dash',
    'disengage',
    'hide',
    'utilize',
] as const;

export type RestrictedActionKind = (typeof RESTRICTED_ACTION_KINDS)[number];

export const CUNNING_ACTION_KEYS = ['dash', 'disengage', 'hide'] as const;

export type CunningActionKey = (typeof CUNNING_ACTION_KEYS)[number];

export type SaveSourceTag = (typeof SAVE_SOURCE_TAGS)[number];

export const CONDITION_ENDS_ON = [
    'allyHelp',
    'ownAction',
    'outOfSight',
    'sourceDown',
] as const;

export const SENSE_FLAG_KEYS = [
    ...MONSTER_SENSE_KEYS,
    'seeInvisible',
] as const;

export const MOVEMENT_MODES = ['fly', 'climb', 'swim', 'hover'] as const;

export const LEAVE_MAP_CONDITIONS = ['blinded', 'restrained'] as const;
export const LEAVE_MAP_MODES = ['banish', 'ethereal', 'engulfed'] as const;

export const MANEUVERS = ['dive', 'squall', 'fireBurst'] as const;

export const ABILITY_TARGETS = [
    'self',
    'eventTarget',
    'eventActor',
    'grantSource',
    'otherEnemy',
    'allAllies',
    'allEnemies',
    'everyone',
    'nearbyAllies',
    'nearbyEnemies',
] as const;

export const AREA_TARGETS = ['nearbyAllies', 'nearbyEnemies'] as const;

export type AreaTarget = (typeof AREA_TARGETS)[number];

export const isAreaTarget = (t: string | undefined): t is AreaTarget =>
    (AREA_TARGETS as readonly string[]).includes(t ?? '');

export const PASSIVE_TARGETS: ReadonlySet<string> = new Set([
    'self',
    'allAllies',
    'allEnemies',
    ...AREA_TARGETS,
]);

export const ATTACK_KINDS = [AttackType.MELEE, AttackType.RANGED] as const;

export const REACTION_ON = ['hitAgainst', 'damageTaken'] as const;

export const DAMAGE_KINDS = [
    AttackType.MELEE,
    AttackType.RANGED,
    'magic',
] as const;

export const DAMAGE_FILTER_KINDS = [
    AttackType.MELEE,
    AttackType.RANGED,
    'magic',
    'physical',
    'all',
] as const;

export const CONDITION_SUBJECTS = [
    'self',
    'eventTarget',
    'eventActor',
    'anyAlly',
    'anyEnemy',
] as const;

type StatVocabFlag = 'baked' | 'timed' | 'dynamic';

const moduleStats = (flag: StatVocabFlag) =>
    moduleVocab('abilityStats')
        .filter((e) => e[flag])
        .map((e) => e.id as ModuleVocabId<'abilityStats'>);

export const DYNAMIC_STATS = [
    'armor',
    'attackBonus',
    'critThreshold',
    'actionsPerTurn',
    'savingThrow',
    'attacksPerAction',
    'checkBonus',
    ...moduleStats('dynamic'),
] as const;

export const BAKED_STATS = [
    'initiative',
    'maxHp',
    'speed',
    ...moduleStats('baked'),
    'minTargets',
    'maxTargets',
    'spellSlots',
    'scale',
    ...ABILITY_KEYS,
] as const;

export const STAT_KEYS = [...DYNAMIC_STATS, ...BAKED_STATS] as const;

export const TIMED_STATS = [
    'armor',
    'attackBonus',
    'critThreshold',
    'initiative',
    'speed',
    ...moduleStats('timed'),
    'actionsPerTurn',
    'savingThrow',
    'checkBonus',
    'scale',
] as const;

export const CONDITION_KEYS = [
    EffectMarker.NO_BONUS_ACTION,
    EffectMarker.NO_REACTION,
    EffectMarker.NO_FREE_ATTACKS,
    EffectMarker.ACTION_OR_BONUS,
    EffectMarker.ONE_ATTACK,
    'disable_melee_attacks',
    'disable_ranged_attacks',
    'disable_spell_casting',
    'no_hostile_spells',
    'no_damage_dealt',
    'indifferent',
    EffectMarker.SKIP_ACTION,
    EffectMarker.IMMOBILIZED,
] as const;

export const SCALE_OPS = ['add', 'subtract', 'set'] as const;

export const DOT_TICKS = [
    'turnStart',
    'turnEnd',
    'failedSave',
    'sourceTurnStart',
] as const;

export const CONDITION_KEY_RE = /^[a-z][a-z0-9_]{0,39}$/;

export type StandardConditionKey = string;

export const isMechanicalConditionKey = (key: unknown): boolean =>
    (CONDITION_KEYS as readonly unknown[]).includes(key);

export const CUSTOM_CONDITION_KEY_RE = /^custom:[a-z0-9-]{1,40}$/;

export type CustomConditionKey = `custom:${string}`;

export const isCustomConditionKey = (key: unknown): key is CustomConditionKey =>
    typeof key === 'string' && CUSTOM_CONDITION_KEY_RE.test(key);

export type AnyConditionKey = string;

export type AbilityTarget = (typeof ABILITY_TARGETS)[number];

export type AttackKind = (typeof ATTACK_KINDS)[number];

export type DamageKind = (typeof DAMAGE_KINDS)[number];

export type DamageFilterKind = (typeof DAMAGE_FILTER_KINDS)[number];

export type ConditionSubject = (typeof CONDITION_SUBJECTS)[number];

export type StatKey = (typeof STAT_KEYS)[number];

export type ConditionImmunityKey =
    | AnyConditionKey
    | 'fear'
    | 'berserk'
    | 'charm';

export function isStaticEffect(e: Effect): e is StaticEffect {
    return (
        e.kind === 'modifyStat' || e.kind === 'damageBonus' || e.kind === 'flag'
    );
}

const CORE_STAT_FLAGS: Partial<Record<string, readonly string[]>> = {
    scale: ['areaOk', 'needsDuration'],
};

export const statFlag = (
    stat: string,
    flag: Exclude<
        keyof VocabEntry<'abilityStats'>,
        'id' | 'defaultValue'
    >
): boolean =>
    !!CORE_STAT_FLAGS[stat]?.includes(flag) ||
    moduleVocab('abilityStats').some((e) => e.id === stat && e[flag]);

export function isBakedStat(stat: StatKey): boolean {
    return (BAKED_STATS as readonly string[]).includes(stat);
}

export function isActionScopedTrigger(t: Trigger): boolean {
    return (
        ((t.event === 'attack' || t.event === 'spellCast') &&
            t.phase === 'before') ||
        (t.event === 'reaction' && t.on === 'hitAgainst')
    );
}

export const ROLL_STATS = ['attackBonus', 'savingThrow', 'checkBonus'] as const;

export const TERRAIN_CONDITION_KINDS = [
    'wall',
    'barrier',
    'hazard',
    'difficult',
] as const;

export type TerrainConditionKind = (typeof TERRAIN_CONDITION_KINDS)[number];
