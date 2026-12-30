import { z } from 'zod';

import { flagBase, ignoreDifficultTerrainFlag, linkableFlagBase } from './base';
import { COUNTER_FLAG_SCHEMAS } from './counter';
import { DAMAGE_FLAG_SCHEMAS } from './damage';
import { SAVE_FLAG_SCHEMAS } from './save';
import { SPELL_FLAG_SCHEMAS } from './spell';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { SPELL_RANK_CAP } from '@/lib/constants/spells/spells';
import { ScaleIdSchema } from '@/lib/utils/abilities/schema/common';
import { AnyConditionSchema } from '@/lib/utils/abilities/schema/effects/condition';
import {
    ATTACK_KINDS,
    CUNNING_ACTION_KEYS,
    SAVE_SOURCE_TAGS,
    SENSE_FLAG_KEYS,
} from '@/lib/utils/abilities/schema/kinds';
import { SYSTEM_FLAG_SCHEMAS } from '@/lib/utils/abilities/schema/system-flags';
import { SKILL_KEYS } from '@/lib/utils/rules/systems/skill-keys';

export const AbilityKeySchema = z.enum(ABILITY_KEYS);

const SkillKeySchema = z.enum(SKILL_KEYS);

const SkillsOrAll = z.union([
    z.literal('all'),
    z.array(SkillKeySchema).max(LIST_LIMITS.parts).min(1),
]);

const AbilitiesOrAll = z.union([
    z.literal('all'),
    z.array(AbilityKeySchema).max(LIST_LIMITS.parts).min(1),
]);

const creatureTypeList = z
    .array(z.string().trim().min(1).max(40))
    .min(1)
    .max(10);

export const FlagSchema = z.discriminatedUnion('flag', [
    z.object({
        ...flagBase,
        flag: z.literal('sense'),
        sense: z.enum(SENSE_FLAG_KEYS),
        range: z.number().int().min(5).max(1000),
    }),
    z.object({
        ...linkableFlagBase,
        flag: z.literal('advantage'),
        attackKind: z.enum([...ATTACK_KINDS, 'all']),
        attackAbility: AbilityKeySchema.optional(),
        againstId: z.string().optional(),
        consumeOn: z.literal('ownAttack').optional(),
        until: z.literal('turnEnd').optional(),
    }),
    z.object({
        ...linkableFlagBase,
        flag: z.literal('disadvantage'),
        attackAbility: AbilityKeySchema.optional(),
        consumeOn: z.literal('ownAttack').optional(),
    }),
    z.object({
        ...linkableFlagBase,
        flag: z.literal('disadvantageForAttackers'),
        vsCreatureTypes: creatureTypeList.optional(),
        consumeOn: z.literal('attackAgainst').optional(),
    }),
    z.object({
        ...linkableFlagBase,
        flag: z.literal('advantageForAttackers'),
        vsCreatureTypes: creatureTypeList.optional(),
        consumeOn: z.literal('attackAgainst').optional(),
    }),
    z.object({ ...flagBase, flag: z.literal('guaranteedHit') }),
    z.object({
        ...flagBase,
        flag: z.literal('scaleFloor'),
        scale: ScaleIdSchema,
        value: z.number().int().min(-100).max(100),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('scaleIgnore'),
        scale: ScaleIdSchema,
    }),
    z.object({
        ...flagBase,
        flag: z.literal('scaleChance'),
        scale: ScaleIdSchema,
        percent: z.number().int().min(1).max(100),
    }),
    z.object({ ...flagBase, flag: z.literal('healMaximize') }),
    z.object({ ...flagBase, flag: z.literal('noHealing') }),
    z.object({
        ...linkableFlagBase,
        flag: z.literal('resistance'),
        damageType: z.string().min(1),
        percent: z
            .number()
            .min(-100)
            .max(100)
            .refine((n) => n !== 0),
        attackKind: z.enum(ATTACK_KINDS).optional(),
        school: z.string().min(1).optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('spellAbsorb'),
        school: z.string().min(1),
        percent: z.number().int().min(1).max(100),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('castSpellOnHit'),
        spellIds: z.array(z.string().min(1)).max(LIST_LIMITS.refs).min(1),
        chance: z.number().int().min(1).max(100).optional(),
        attackKind: z.enum(ATTACK_KINDS).optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('counterAttack'),
        // old records may hold "magic" — spells never trigger retaliation
        attackKinds: z.preprocess(
            (v) => (Array.isArray(v) ? v.filter((k) => k !== 'magic') : v),
            z.array(z.enum(ATTACK_KINDS)).max(LIST_LIMITS.parts)
        ),
        bonusPercent: z.number().min(0),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('thorns'),
        damage: z.number().int().min(1).max(500),
        damageType: z.string().min(1),
        attackKinds: z
            .array(z.enum(ATTACK_KINDS))
            .max(LIST_LIMITS.parts)
            .min(1),
        whileTempHp: z.boolean().optional(),
        upcastDamage: z.number().int().min(1).max(100).optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('spellTargeting'),
        mode: z.enum(['area', 'all']),
        spellIds: z
            .array(z.string().min(1))
            .max(LIST_LIMITS.refs)
            .min(1)
            .optional(),
        school: z.string().min(1).optional(),
        maxTargets: z.number().int().min(2).optional(),
        maxLevel: z.number().int().min(1).max(SPELL_RANK_CAP).optional(),
    }),
    z.object({ ...flagBase, flag: z.literal('attackHitsAllEnemies') }),
    z.object({ ...flagBase, flag: z.literal('seeEnemyHp') }),
    z.object({
        ...flagBase,
        flag: z.literal('lifesteal'),
        percent: z.number().int().min(1).max(100),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('multiTargetFalloff'),
        percent: z.number().int().min(1).max(100),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('chainShot'),
        jumps: z.number().int().min(1).max(5),
        percent: z.number().int().min(1).max(100),
    }),
    z.object({ ...flagBase, flag: z.literal('strikeAndReturn') }),
    ...DAMAGE_FLAG_SCHEMAS,
    z.object({
        ...flagBase,
        flag: z.literal('extraSummons'),
        count: z.number().int().min(1).max(5),
        spellIds: z
            .array(z.string().min(1))
            .max(LIST_LIMITS.refs)
            .min(1)
            .optional(),
    }),
    z.object({ ...flagBase, flag: z.literal('piercingShot') }),
    z.object({
        ...flagBase,
        flag: z.literal('fireWave'),
        percent: z.number().int().min(1).max(100),
        size: z.number().int().min(5).max(120),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('banishSummons'),
        percent: z.number().int().min(1).max(100),
    }),
    ...SAVE_FLAG_SCHEMAS,
    ...SPELL_FLAG_SCHEMAS,
    z.object({
        ...linkableFlagBase,
        flag: z.literal('saveDisadvantage'),
        abilities: AbilitiesOrAll,
        vsTags: z
            .array(z.enum(SAVE_SOURCE_TAGS))
            .max(LIST_LIMITS.parts)
            .min(1)
            .optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('autoFailSave'),
        abilities: z.array(AbilityKeySchema).max(LIST_LIMITS.parts).min(1),
    }),
    z.object({
        ...linkableFlagBase,
        flag: z.literal('checkAdvantage'),
        skills: SkillsOrAll,
    }),
    z.object({
        ...linkableFlagBase,
        flag: z.literal('checkDisadvantage'),
        skills: SkillsOrAll,
    }),
    z.object({ ...flagBase, flag: z.literal('autoCritAdjacent') }),
    z.object({ ...flagBase, flag: z.literal('proneDefense') }),
    z.object({ ...flagBase, flag: z.literal('twoWeaponFighting') }),
    z.object({ ...flagBase, flag: z.literal('evasion') }),
    z.object({
        ...flagBase,
        flag: z.literal('cunningAction'),
        actions: z
            .array(z.enum(CUNNING_ACTION_KEYS))
            .max(LIST_LIMITS.parts)
            .min(1)
            .optional(),
    }),
    z.object({ ...flagBase, flag: z.literal('critImmunity') }),
    z.object({ ...flagBase, flag: z.literal('passesWalls') }),
    ignoreDifficultTerrainFlag,
    z.object({
        ...flagBase,
        flag: z.literal('conditionImmunity'),
        conditions: z.union([
            z.literal('all'),
            z
                .array(
                    z.union([
                        AnyConditionSchema,
                        z.enum(['fear', 'berserk', 'charm']),
                    ])
                )
                .max(LIST_LIMITS.parts)
                .min(1),
        ]),
    }),
    ...COUNTER_FLAG_SCHEMAS,
    ...SYSTEM_FLAG_SCHEMAS,
]);
