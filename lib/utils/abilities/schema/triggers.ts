import { z } from 'zod';

import { ATTACK_KINDS, REACTION_ON } from './kinds';
import { SYSTEM_TRIGGER_SCHEMAS } from './system-triggers';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { SPELL_RANK_CAP } from '@/lib/constants/spells/spells';
import { ScaleIdSchema } from '@/lib/utils/abilities/schema/common';

export { isActionScopedTrigger } from './kinds';

const attackRole = z.enum(['attacker', 'target']);

const hitSource = z.enum(['weapon', 'spell', 'any']);

const phase = z.enum(['before', 'after']);

export const TriggerSchema = z.discriminatedUnion('event', [
    z.object({ event: z.literal('passive') }),
    z.object({ event: z.literal('battleStart') }),
    z.object({ event: z.literal('roundStart') }),
    z.object({ event: z.literal('roundEnd') }),
    z.object({ event: z.literal('turnStart') }),
    z.object({ event: z.literal('turnEnd') }),
    z.object({
        event: z.literal('attack'),
        phase,
        role: attackRole,
        attackKind: z.enum(ATTACK_KINDS).optional(),
    }),
    z.object({
        event: z.literal('hit'),
        role: attackRole,
        whose: z.enum(['self', 'ally']).optional(),
        attackKind: z.enum(ATTACK_KINDS).optional(),
        source: hitSource.optional(),
    }),
    z.object({
        event: z.literal('miss'),
        role: attackRole,
        attackKind: z.enum(ATTACK_KINDS).optional(),
        source: hitSource.optional(),
    }),
    z.object({
        event: z.literal('damageTaken'),
        role: z.enum(['target', 'source']),
        damageKinds: z
            .array(z.string().min(1))
            .max(LIST_LIMITS.refs)
            .min(1)
            .optional(),
        minAmount: z.number().int().min(1).optional(),
    }),
    z.object({
        event: z.literal('healed'),
        role: z.enum(['target', 'healer']),
        fromSpell: z.literal(true).optional(),
    }),
    z.object({
        event: z.literal('saveResolved'),
        result: z.enum(['success', 'fail', 'any']),
        role: z.enum(['saver', 'caster']),
        ability: z.enum(ABILITY_KEYS).optional(),
    }),
    z.object({
        event: z.literal('moved'),
        cause: z.enum(['voluntary', 'forced', 'any']),
    }),
    z.object({
        event: z.literal('kill'),
        role: z.enum(['killer', 'killerSide', 'victimSide']),
    }),
    z.object({ event: z.literal('lethalDamage') }),
    z.object({
        event: z.literal('checkResolved'),
        scale: ScaleIdSchema,
        result: z.enum(['success', 'fail', 'any']),
        whose: z.enum(['self', 'ally']),
    }),
    z.object({ event: z.literal('effectExpired') }),
    z.object({
        event: z.literal('opportunity'),
        on: z.enum(['leaveReach', 'critical', 'any']),
    }),
    z.object({
        event: z.literal('spellCast'),
        phase,
        role: z.enum(['caster', 'target']),
        whose: z.enum(['self', 'ally']).optional(),
        spellIds: z
            .array(z.string().min(1))
            .max(LIST_LIMITS.refs)
            .min(1)
            .optional(),
        school: z.string().min(1).optional(),
        spellLevels: z
            .array(z.number().int().min(1).max(SPELL_RANK_CAP))
            .max(LIST_LIMITS.parts)
            .min(1)
            .optional(),
    }),
    ...SYSTEM_TRIGGER_SCHEMAS,
    z.object({
        event: z.literal('reaction'),
        on: z.enum(REACTION_ON),
        whose: z.enum(['self', 'ally']).optional(),
        attackKind: z.enum(ATTACK_KINDS).optional(),
        rangeFt: z.number().int().min(5).max(600).optional(),
    }),
    z.object({
        event: z.literal('rest'),
        kind: z.enum(['short', 'long', 'any']).default('any'),
    }),
    z.object({ event: z.literal('bonusAction') }),
    z.object({ event: z.literal('action') }),
]);

export type Trigger = z.infer<typeof TriggerSchema>;

export type TriggerEvent = Trigger['event'];
