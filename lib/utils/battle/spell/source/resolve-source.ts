import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    cooldownLeft,
    poolLeft,
    withinCountLimits,
} from '@/lib/utils/abilities/engine/core/run/usage';
import { lairOf, offTurnActionsOf } from '@/lib/utils/battle/actions/access';
import { currentOf } from '@/lib/utils/battle/common/control';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { grantMoveBlock } from '@/lib/utils/battle/spell/source/grant-move';
import { isGrantLive } from '@/lib/utils/battle/spell/source/inline-grant';
import { spellLimitError } from '@/lib/utils/battle/spell/source/limit-error';
import { spellLimitBlock } from '@/lib/utils/battle/spell/source/limits';
import { BattleRuleError, ruleErrorOf } from '@/lib/utils/battle/store';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { BattleParticipant } from '@/types/battle';

export type SpellSourceRequest = {
    spellId: string;
    legendaryKey?: string;
    free?: boolean;
    slotKey?: string;
    grantKey?: string;
    castLevel?: number;
};

/** The legendary or lair action the spell is cast by, if the request names one */
function legendarySource(
    ctx: BattleMutationContext,
    caster: BattleParticipant,
    data: SpellSourceRequest
) {
    const lair = lairOf(ctx.meta.rules);

    const offTurn = offTurnActionsOf(ctx.meta.rules);

    const legendaryAbility = data.legendaryKey
        ? [...offTurn.abilities(caster), ...lair.abilities(caster)].find(
              (a) =>
                  a.key === data.legendaryKey &&
                  a.perform?.kind === 'spell' &&
                  a.perform.spellId === data.spellId
          )
        : undefined;

    if (data.legendaryKey) {
        if (!legendaryAbility)
            throw new BattleRuleError(
                'action_rejected',
                API_ERRORS.BATTLE_NO_SUCH_LEGENDARY_SPELL
            );

        const blocker = legendaryAbility.limits?.lair
            ? lair.blocker(caster, ctx.scene.round, legendaryAbility.key)
            : offTurn.blocker(caster, currentOf(ctx), legendaryAbility);

        if (blocker) throw ruleErrorOf('action_rejected', blocker);

        if (!withinCountLimits(caster, legendaryAbility))
            throw new BattleRuleError(
                'ability_limit',
                API_ERRORS.BATTLE_USES_EXHAUSTED
            );

        const wait = cooldownLeft(caster, legendaryAbility, ctx.scene.round);

        if (wait > 0)
            throw new BattleRuleError(
                'ability_limit',
                API_ERRORS.ABILITY_COOLDOWN,
                { rounds: wait }
            );
    }

    return legendaryAbility;
}

/** The grant the cast is paid from: the named one, or the only one there is */
function pickGrant(
    ctx: BattleMutationContext,
    caster: BattleParticipant,
    data: SpellSourceRequest,
    free: boolean
) {
    const ownGrants = free
        ? []
        : (caster.spellcasting.grants ?? []).filter(
              (g) => g.spellId === data.spellId
          );

    const spellGrants = ownGrants.filter((g) => !g.inline);

    let grant = data.grantKey
        ? ownGrants.find((g) => g.key === data.grantKey)
        : undefined;

    if (
        data.grantKey &&
        (!grant ||
            !isGrantLive(
                grant,
                ctx.scene.round,
                ctx.participants,
                ctx.meta.rules
            ))
    )
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_SPELL_SOURCE_UNAVAILABLE
        );

    if (!data.grantKey && data.slotKey) {
        if (
            !caster.spellcasting.slotSpells?.includes(data.spellId) &&
            !spellGrants.some((g) => g.via === 'slotOrGrant') &&
            spellGrants.length > 0
        )
            throw new BattleRuleError(
                'action_rejected',
                API_ERRORS.GRANT_NO_SLOT
            );
    } else if (!data.grantKey && spellGrants.length > 1) {
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_SPELL_SOURCE_REQUIRED
        );
    } else if (!data.grantKey && spellGrants.length === 1) {
        grant = spellGrants[0];
    }

    if (data.grantKey && data.slotKey)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_SPELL_SLOT_OR_SOURCE
        );

    return grant;
}

/** A cast at a higher level than the grant's own costs more of it */
function atCastLevel(
    picked: ReturnType<typeof pickGrant>,
    data: SpellSourceRequest
) {
    let grant = picked;

    if (
        grant &&
        data.castLevel !== undefined &&
        (!grant.upcast ||
            data.castLevel < (grant.castLevel ?? 0) ||
            data.castLevel > grant.upcast.maxLevel)
    )
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_ITEM_UPCAST_LEVEL_INVALID
        );

    if (data.castLevel !== undefined && grant?.upcast)
        grant = {
            ...grant,
            cost:
                (grant.cost ?? 1) +
                (data.castLevel - (grant.castLevel ?? 0)) *
                    grant.upcast.extraCost,
        };

    return grant;
}

export function resolveSpellSource(
    ctx: BattleMutationContext,
    caster: BattleParticipant,
    spell: CastableSpell,
    data: SpellSourceRequest
) {
    const legendaryAbility = legendarySource(ctx, caster, data);

    const free = ctx.isDM && data.free === true;

    const grant = atCastLevel(pickGrant(ctx, caster, data, free), data);

    if (
        !free &&
        !legendaryAbility &&
        !grant &&
        !caster.spellcasting.knownSpells.includes(data.spellId)
    ) {
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_CASTER_UNKNOWN_SPELL
        );
    }

    if (grant && data.slotKey)
        throw new BattleRuleError('action_rejected', API_ERRORS.GRANT_NO_SLOT);

    if (grant?.legendaryOnly && !legendaryAbility)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.SPELL_LEGENDARY_ONLY
        );

    if (
        grant?.pool &&
        (poolLeft(caster, grant.pool) ?? -1) < (grant.cost ?? 1)
    ) {
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.SPELL_USES_EMPTY
        );
    }

    const moveBlock = grantMoveBlock(
        caster,
        grant,
        ctx.scene.round,
        ctx.meta.rules
    );

    if (moveBlock) throw new BattleRuleError('action_rejected', moveBlock);

    if (grant?.castLevel !== undefined && grant.castLevel < spell.level)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_SOURCE_LEVEL_TOO_LOW
        );

    if (!free) {
        const block = spellLimitBlock(
            caster,
            data.spellId,
            spell.definition.casting?.limits,
            ctx.scene.round
        );

        if (block) throw spellLimitError(block);
    }

    return { legendaryAbility, free, grant };
}
