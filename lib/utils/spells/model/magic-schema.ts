import { z } from 'zod';

import {
    AttributeEntrySchema,
    opaque,
} from '@/lib/utils/spells/model/attribute-schema';

export const SPELL_MAGIC_KINDS = [
    'petty',
    'arcane',
    'hedge',
    'witchcraft',
    'chaos',
    'blessing',
    'miracle',
] as const;

export type SpellMagicKind = (typeof SPELL_MAGIC_KINDS)[number];

const tagList = z.array(z.string().trim().min(1).max(40)).min(1).max(6);

export const SpellMagicSchema = z.object({
    cn: z.number().int().min(0).max(30),
    kind: z.enum(SPELL_MAGIC_KINDS),
    overcast: z.enum(['dice', 'targets']).nullable().default(null),
    attribute: z
        .union([
            AttributeEntrySchema,
            z.array(AttributeEntrySchema).min(1).max(4),
        ])
        .optional(),
    /** Damage is a magic missile: the caster's power bonus is added and the cast roll picks the hit location */
    missile: z.boolean().optional(),
    /** Armour (`ap`) or toughness and armour (`tbAp`) the damage ignores */
    ignore: z.enum(['ap', 'tbAp', 'metalAp']).optional(),
    /** The cast roll's SL is added to the dice damage */
    slBonus: z.boolean().optional(),
    /** Characteristic whose bonus the flat damage or heal adds */
    scale: z
        .string()
        .regex(/^[a-z]{1,4}$/)
        .optional(),
    /** Per-target tags of the damage: only/except limit who is hurt, `bonus` adds `floor(SL / perSl)` to tagged targets */
    tagged: opaque(
        z.strictObject({
            only: tagList.optional(),
            except: tagList.optional(),
            bonus: z
                .strictObject({
                    tags: tagList,
                    perSl: z.number().int().min(1).max(3),
                })
                .optional(),
        })
    ).optional(),
});

export type SpellMagic = z.infer<typeof SpellMagicSchema>;
