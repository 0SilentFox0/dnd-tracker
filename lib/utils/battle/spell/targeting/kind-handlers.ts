import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    isActive,
    isTargetable,
} from '@/lib/utils/abilities/engine/core/participants';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { sightedTargets } from '@/lib/utils/battle/grid/reach/sight';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import type { TargetingCtx } from '@/lib/utils/battle/spell/targeting/context';
import { inReachOf } from '@/lib/utils/battle/spell/targeting/healing';
import { resolvePicked } from '@/lib/utils/battle/spell/targeting/picked';
import {
    fail,
    type SpellTargetResolution,
} from '@/lib/utils/battle/spell/targeting/types';
import type { CastTargeting as SpellTargetingDef } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

type Kind = SpellTargetingDef['kind'];

type Handler<K extends Kind> = (
    targeting: Extract<SpellTargetingDef, { kind: K }>,
    ctx: TargetingCtx
) => SpellTargetResolution;

const ids = (ctx: TargetingCtx, filter: (p: BattleParticipant) => boolean) =>
    ctx.ps.filter(filter).map((p) => p.basicInfo.id);

const sighted = (
    ctx: TargetingCtx,
    filter: (p: BattleParticipant) => boolean
) =>
    ctx.live
        ? sightedTargets(
              ctx.live.map,
              ctx.ps,
              ctx.caster,
              ids(ctx, filter),
              cellFeetOf(ctx.live.rules)
          )
        : ids(ctx, filter);

const sideOf = (ctx: TargetingCtx) => ctx.caster.basicInfo.side;

const reached = ({ caster, spell, map }: TargetingCtx) =>
    inReachOf(caster, spell.heals, map);

const allyDead: Handler<'allyDead'> = (_t, ctx) => {
    const { picked } = ctx;

    if (picked.length !== 1)
        return fail(textRef('battleActions.spell.target.pickOneFallen'));

    return picked[0].basicInfo.side === sideOf(ctx) && !isActive(picked[0])
        ? { ok: true, targetIds: [picked[0].basicInfo.id] }
        : fail(textRef('battleActions.spell.target.mustBeFallen'));
};

const allAlliesDead: Handler<'allAlliesDead'> = (_t, ctx) => {
    const fallen = ids(
        ctx,
        (p) => !isActive(p) && p.basicInfo.side === sideOf(ctx)
    );

    return fallen.length > 0
        ? { ok: true, targetIds: fallen }
        : fail(textRef('battleActions.spell.target.noFallen'));
};

export const KIND_HANDLERS: { [K in Kind]: Handler<K> } = {
    self: (_t, ctx) => ({ ok: true, targetIds: [ctx.caster.basicInfo.id] }),
    allAllies: (_t, ctx) => ({
        ok: true,
        targetIds: ids(
            ctx,
            (p) => reached(ctx)(p) && p.basicInfo.side === sideOf(ctx)
        ),
    }),
    allEnemies: (_t, ctx) => ({
        ok: true,
        targetIds: sighted(
            ctx,
            (p) => isTargetable(p) && isHostile(ctx.map, ctx.caster, p)
        ),
    }),
    everyone: (_t, ctx) => ({
        ok: true,
        targetIds: sighted(ctx, reached(ctx)),
    }),
    allAlliesDead,
    allyDead,
    ally: resolvePicked,
    enemy: resolvePicked,
    area: resolvePicked,
    template: resolvePicked,
};
