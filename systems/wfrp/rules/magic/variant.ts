import type { z } from 'zod';

import { bonus } from '../characteristics/derive';
import { participantChars } from '../combat/participant';

import {
    type AttributeEntry,
    replaceParticipant,
    textRef,
    upsertLabeled,
} from '@/lib/utils/battle/kit';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import {
    WfrpCastVariantSchema,
    WfrpSuffocateSchema,
} from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';

export type CastVariant = z.infer<typeof WfrpCastVariantSchema>;

export function castVariantOf(
    effects: readonly { kind: string }[] | undefined
): CastVariant | undefined {
    for (const e of effects ?? []) {
        const parsed = WfrpCastVariantSchema.safeParse(e);

        if (parsed.success) return parsed.data;
    }

    return undefined;
}

export const variantAttributes = (v: CastVariant | undefined): AttributeEntry[] =>
    v?.attribute === undefined ? [] : [v.attribute].flat();

/** The chosen variant's `extra` effects join the cast's effects */
export const withVariantExtras = (
    effects: readonly { kind: string }[] | undefined
): readonly { kind: string }[] => [
    ...(effects ?? []),
    ...(castVariantOf(effects)?.extra ?? []),
];

/** Smoke: the targets suffocate for the caster's Willpower bonus rounds */
export function applyVariantSuffocate(
    ps: BattleParticipant[],
    effects: readonly { kind: string }[],
    ctx: { casterId?: string; targetIds: readonly string[]; round: number }
): SystemConditionResult {
    const caster = ps.find((p) => p.basicInfo.id === ctx.casterId);

    if (!caster || !effects.some((e) => WfrpSuffocateSchema.safeParse(e).success))
        return { participants: ps, messages: [] };

    const rounds = Math.max(1, bonus(participantChars(caster), 'wp'));

    let participants = ps;

    for (const id of new Set(ctx.targetIds)) {
        const target = participants.find((p) => p.basicInfo.id === id);

        if (!target) continue;

        participants = replaceParticipant(
            participants,
            upsertLabeled(
                target,
                {
                    timedKey: 'wfrp:suffocate',
                    name: 'wfrp.suffocate',
                    label: textRef('battleWfrp.log.suffocateLabel'),
                    type: 'debuff',
                    rounds,
                    stackable: false,
                    abilityEffects: [{ kind: 'wfrpSuffocate' }],
                },
                ctx.round
            )
        );
    }

    return { participants, messages: [] };
}
