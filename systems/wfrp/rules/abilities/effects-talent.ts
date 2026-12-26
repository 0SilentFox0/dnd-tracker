import { z } from 'zod';

import { WFRP_CONDITION_KEYS } from '@/systems/wfrp/constants/conditions';
import { SKILL_ADVANCE_KEY_RE } from '@/systems/wfrp/rules/characteristics/constants';
import { isSituation } from '@/systems/wfrp/rules/percentile/test-groups';
import { PASSION_GROUP_MAX } from '@/systems/wfrp/rules/traits/kinds';

export const WfrpConditionGuardSchema = z
    .strictObject({
        kind: z.literal('wfrpConditionGuard'),
        condition: z.enum(WFRP_CONDITION_KEYS),
        reduce: z.number().int().min(1).max(2).optional(),
        per: z.enum(['encounter', 'always']).optional(),
        testSkill: z.string().min(1).optional(),
    })
    .refine((e) => e.reduce !== undefined || e.testSkill !== undefined, {
        message: 'abilities.validation.wfrpEffectEmpty',
    });

/** Penalty keys a talent may soften; a public contract of `collectAttackMods` */
export const ATTACK_MOD_KEYS = [
    'calledShot',
    'range.long',
    'range.extreme',
    'cover',
    'prone',
    'enclosed',
    'moved',
    'weather',
    'difficult',
    'proneSelf',
] as const;

export const WfrpAttackModFloorSchema = z.strictObject({
    kind: z.literal('wfrpAttackModFloor'),
    attack: z.enum(['melee', 'ranged']),
    keys: z.array(z.enum(ATTACK_MOD_KEYS)).min(1).max(ATTACK_MOD_KEYS.length),
    floor: z.number().int().min(-2).max(0),
    when: z.enum(['advantage', 'aimed']).optional(),
});

export const WfrpWeaponFlawSchema = z
    .strictObject({
        kind: z.literal('wfrpWeaponFlaw'),
        flaw: z.enum(['dangerous', 'reload']),
        ignore: z.literal(true).optional(),
        by: z.literal(-1).optional(),
        groups: z.array(z.string().min(1)).min(1).max(8).optional(),
    })
    .refine((e) => (e.flaw === 'dangerous' ? e.ignore : e.by !== undefined), {
        message: 'abilities.validation.wfrpEffectEmpty',
    });

export const WfrpDamageBonusSchema = z.strictObject({
    kind: z.literal('wfrpDamageBonus'),
    attack: z.enum(['melee', 'ranged']),
    value: z.number().int().min(1).max(4),
    when: z.enum(['advantage', 'charge']).optional(),
    ignoreFlaws: z
        .array(z.enum(['partial', 'weakpoints']))
        .min(1)
        .max(2)
        .optional(),
});

export const WfrpFearlessSchema = z.strictObject({
    kind: z.literal('wfrpFearless'),
    group: z.string().trim().min(1).max(PASSION_GROUP_MAX),
});

export const WfrpAdvanceModSchema = z
    .strictObject({
        kind: z.literal('wfrpAdvanceMod'),
        skill: z.string().regex(SKILL_ADVANCE_KEY_RE),
        inCareer: z.literal(true).optional(),
        flatCost: z.number().int().min(10).max(500).optional(),
        exceptSpec: z.array(z.string().min(1).max(40)).min(1).max(4).optional(),
    })
    .refine((e) => e.inCareer !== undefined || e.flatCost !== undefined, {
        message: 'abilities.validation.wfrpEffectEmpty',
    });

export const SPELL_XP_KINDS = ['arcane', 'petty', 'witch'] as const;

export type SpellXpKind = (typeof SPELL_XP_KINDS)[number];

export const WfrpSpellPickSchema = z.strictObject({
    kind: z.literal('wfrpSpellPick'),
    spellLists: z.array(z.string().trim().min(1).max(60)).min(1).max(12),
    count: z.number().int().min(1).max(5),
    xp: z.enum(SPELL_XP_KINDS).optional(),
});

export const SESSION_POWERS = ['ignoreNegatives', 'autoPass'] as const;

export type SessionPowerKind = (typeof SESSION_POWERS)[number];

export const WfrpSessionPowerSchema = z.strictObject({
    kind: z.literal('wfrpSessionPower'),
    power: z.enum(SESSION_POWERS),
    test: z.string().min(1).max(60).optional(),
    when: z.string().refine(isSituation).optional(),
});

export const WfrpFortuneMaxSchema = z.strictObject({
    kind: z.literal('wfrpFortuneMax'),
    add: z.number().int().min(1).max(3),
});

export const WFRP_TALENT_EFFECT_SCHEMAS = [
    WfrpConditionGuardSchema,
    WfrpAttackModFloorSchema,
    WfrpWeaponFlawSchema,
    WfrpDamageBonusSchema,
    WfrpFearlessSchema,
    WfrpAdvanceModSchema,
    WfrpSpellPickSchema,
    WfrpSessionPowerSchema,
    WfrpFortuneMaxSchema,
] as const;
