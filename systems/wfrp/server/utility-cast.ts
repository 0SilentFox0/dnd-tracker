import type { SystemServer } from '@/lib/server/systems/types';
import { WfrpCorruptionSchema } from '@/systems/wfrp/rules/ability-effects';
import { applyWfrpBodyEffects } from '@/systems/wfrp/rules/magic/body-effects';
import {
    isPendingEmpty,
    mergePending,
    pendingOf,
} from '@/systems/wfrp/rules/magic/spell-state';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';

export const WFRP_UTILITY_KINDS = ['wfrpCorruption', 'wfrpAilment', 'wfrpCrit'] as const;

const FUMBLE_DIE = 10;

type Input = Parameters<NonNullable<SystemServer['utilityCast']>>[0];

const fumbleRoll = () => Math.floor(Math.random() * FUMBLE_DIE) + 1;

/** A mishap queues one roll of corruption for the caster and every target of the `onFumble` rows */
function backfire(input: Input, ids: string[]) {
    const rows = input.effects.flatMap((e) => {
        const p = WfrpCorruptionSchema.safeParse(e);

        return p.success && p.data.onFumble ? [p.data] : [];
    });

    if (rows.length === 0) return undefined;

    const roll = rows.reduce((sum) => sum + fumbleRoll(), 0);

    const resourcesOf = new Map(
        (input.targets ?? []).map((t) => [t.participant.basicInfo.id, t.resources])
    );

    return Object.fromEntries(
        ids.map((id) => [
            id,
            {
                wfrpPending: mergePending(
                    pendingOf(
                        id === input.participant.basicInfo.id
                            ? input.resources
                            : resourcesOf.get(id)
                    ),
                    { corruption: roll }
                ),
            },
        ])
    );
}

/** Body effects queue into `resources.wfrpPending` of the caster, or of each touched target */
export const wfrpUtilityCast: NonNullable<SystemServer['utilityCast']> = (input) => {
    const { participant, effects, sl, resources, rules, targets, mishap } = input;

    const casterId = participant.basicInfo.id;

    const touched = targets ?? [{ participant, resources }];

    const ids = [...new Set([casterId, ...touched.map((t) => t.participant.basicInfo.id)])];

    if (mishap) return backfire(input, ids);

    const resourcesOf = new Map(touched.map((t) => [t.participant.basicInfo.id, t.resources]));

    resourcesOf.set(casterId, resources);

    const people = [
        participant,
        ...touched.map((t) => t.participant).filter((p) => p.basicInfo.id !== casterId),
    ].map((p) => withWfrpState(p, { pending: undefined }));

    const targetIds = touched.map((t) => t.participant.basicInfo.id);

    const { participants } = applyWfrpBodyEffects(people, effects, {
        casterId,
        targetIds,
        woundedIds: people
            .filter((p) => p.combatStats.currentHp < p.combatStats.maxHp)
            .map((p) => p.basicInfo.id),
        sl,
        round: 0,
        rules,
        rng: Math.random,
    });

    const patches: Record<string, unknown> = {};

    for (const p of participants) {
        const added = wfrpState(p).pending ?? {};

        if (isPendingEmpty(added)) continue;

        const id = p.basicInfo.id;

        patches[id] = { wfrpPending: mergePending(pendingOf(resourcesOf.get(id)), added) };
    }

    return Object.keys(patches).length > 0 ? patches : undefined;
};
