import { API_ERRORS } from '@/lib/constants/api-errors';
import { CombatStatus } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { isDying } from '@/lib/utils/battle/death-saves';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import type { TargetingCtx } from '@/lib/utils/battle/spell/targeting/context';
import {
    projectileCap,
    spellChain,
    spellTargetingFor,
    spreadProjectiles,
    upcastExtra,
    validateSpellTargetCount,
} from '@/lib/utils/battle/spell/targeting/skill-widening';
import {
    fail,
    type SpellTargetResolution,
} from '@/lib/utils/battle/spell/targeting/types';
import type { CastTargeting as SpellTargetingDef } from '@/lib/utils/spells/model/schema';

type PickedTargeting = Extract<
    SpellTargetingDef,
    { kind: 'ally' | 'enemy' | 'area' | 'template' }
>;

const isMulti = (t: PickedTargeting) =>
    t.kind === 'area' || t.kind === 'template';

function sideError(
    targeting: PickedTargeting,
    ctx: TargetingCtx
): SpellTargetResolution | null {
    const { map, caster, picked } = ctx;

    const wanted = isMulti(targeting)
        ? (targeting as Extract<PickedTargeting, { side: string }>).side
        : targeting.kind;

    const downed = !isMulti(targeting) && !!targeting.filter?.downed;

    const bad = picked.some(
        (p) =>
            !(
                isActive(p) ||
                ((wanted === 'ally' || wanted === 'all') && isDying(p)) ||
                (downed && p.combatStats.status === CombatStatus.UNCONSCIOUS)
            ) ||
            (wanted !== 'all' &&
                !isHostile(map, caster, p) !== (wanted === 'ally'))
    );

    return bad
        ? fail(
              textRef(
                  wanted === 'ally'
                      ? 'battleActions.spell.target.mustBeAlly'
                      : 'battleActions.spell.target.mustBeEnemy'
              )
          )
        : null;
}

function targetCap(targeting: PickedTargeting, ctx: TargetingCtx) {
    const { ps, caster, spell, mapCtx } = ctx;

    if (isMulti(targeting))
        return {
            mode: 'single' as const,
            maxTargets: (targeting as { maxTargets: number }).maxTargets,
        };

    const base = spellTargetingFor(ps, caster.basicInfo.id, spell);

    return {
        ...base,
        maxTargets: base.maxTargets + upcastExtra(caster, spell, mapCtx),
    };
}

export function resolvePicked(
    targeting: PickedTargeting,
    ctx: TargetingCtx
): SpellTargetResolution {
    const { ps, caster, spell, mapCtx, map, picked, chosenIds } = ctx;

    if (picked.length === 0)
        return fail(textRef('battleActions.spell.target.pickTarget'));

    const sideFail = sideError(targeting, ctx);

    if (sideFail) return sideFail;

    const filtered = picked.some(
        (p) =>
            !matchesTargetFilter(
                p,
                targeting.filter,
                { spellLevel: spell.level, castLevel: mapCtx.castLevel },
                mapCtx.rules,
                { caster, map }
            )
    );

    if (filtered) return fail(API_ERRORS.BATTLE_SPELL_TARGET_FILTER);

    if (map && targeting.kind === 'area' && targeting.chain) {
        if (picked.length !== 1)
            return fail(textRef('battleActions.spell.target.pickChainFirst'));

        return {
            ok: true,
            targetIds: spellChain(
                { participants: ps, caster },
                targeting,
                picked[0],
                map
            ).map((p) => p.basicInfo.id),
        };
    }

    const skill = targetCap(targeting, ctx);

    if ('projectiles' in targeting && targeting.projectiles) {
        const cap = isMulti(targeting)
            ? skill.maxTargets
            : projectileCap(caster, spell, skill.maxTargets);

        return spreadProjectiles(
            picked.map((p) => p.basicInfo.id),
            chosenIds,
            cap
        );
    }

    if (!validateSpellTargetCount(skill, picked.length))
        return fail(textRef('battleActions.spell.target.tooMany'));

    return { ok: true, targetIds: picked.map((p) => p.basicInfo.id) };
}
