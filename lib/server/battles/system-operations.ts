import { API_ERRORS } from '@/lib/constants/api-errors';
import type { Loaded } from '@/lib/server/battles/operation-factory';
import {
    systemBattleOperation,
    systemBattleOperationOf,
} from '@/lib/server/systems/lookup';
import type { BattleOperationDeps } from '@/lib/server/systems/types';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleAccessError, BattleRuleError } from '@/lib/utils/battle/store';

export const mutateSystemOperation =
    (name: string, missing: string) =>
    async (ctx: BattleMutationContext, body: unknown) =>
        (await loadSystemOperation(name, missing)).mutate(ctx, body);

export async function loadSystemOperation(
    name: string,
    missing: string
): Promise<Loaded<unknown>> {
    const known = systemBattleOperation(name);

    if (!known)
        throw new BattleAccessError(404, API_ERRORS.BATTLE_UNKNOWN_OPERATION);

    const deps: BattleOperationDeps = {
        attack: async (ctx, request, resume, replay) => {
            const { createAttackMutation } = await import(
                '@/lib/server/battles/mutations/attack/attack-mutation'
            );

            return createAttackMutation(undefined, replay)(
                ctx,
                request,
                resume
            );
        },
        spell: async (ctx, request, resume) => {
            const { createSpellMutation } = await import(
                '@/lib/server/battles/mutations/spell/spell-mutation'
            );

            return createSpellMutation()(ctx, request, resume);
        },
        legendary: async (ctx, request) => {
            const { legendaryMutation } = await import(
                '@/lib/server/battles/mutations/core-action/legendary-mutation'
            );

            return legendaryMutation(ctx, request);
        },
    };

    const { schema } = await known.load(deps);

    const mutate = async (ctx: BattleMutationContext, body: unknown) => {
        const op = systemBattleOperationOf(ctx.meta.rules, name);

        if (!op) throw new BattleRuleError('action_rejected', missing);

        const loaded = await op.load(deps);

        return loaded.mutate(ctx, loaded.schema.parse(body) as never);
    };

    return { schema, mutate };
}
