import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    isAirborne,
} from '@/lib/utils/abilities/engine/core/participants';
import { indifferentTowardIds } from '@/lib/utils/battle/conditions/indifferent';
import { conditionSourceIds } from '@/lib/utils/battle/conditions/query';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { isMeasurable } from '@/lib/utils/battle/grid/occupancy';
import { sightedTargets, wallsAllowSight } from '@/lib/utils/battle/grid/sight';
import {
    isHostile,
    modeTargetHiddenText,
} from '@/lib/utils/battle/modes/engine';
import { canInteract } from '@/lib/utils/battle/participant/off-map';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import { extendedRangeFeet } from '@/lib/utils/battle/spell/attack-type';
import {
    outOfRange,
    resolveSkillRadius,
    resolveTemplate,
} from '@/lib/utils/battle/spell/targeting/aim';
import type { TargetingCtx } from '@/lib/utils/battle/spell/targeting/context';
import { KIND_HANDLERS } from '@/lib/utils/battle/spell/targeting/kind-handlers';
import {
    skillAllTargets,
    spellTargetingFor,
    spreadProjectiles,
    upcastExtra,
} from '@/lib/utils/battle/spell/targeting/skill-widening';
import {
    fail,
    type SpellMapContext,
    type SpellRef,
    type SpellTargetResolution,
    TARGET_MISSING,
} from '@/lib/utils/battle/spell/targeting/types';
import { withoutWarded } from '@/lib/utils/battle/spell/targeting/ward-filter';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { CastExtension } from '@/lib/utils/rules/systems/types';
import type { CastTargeting as SpellTargetingDef } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const PICKED_KINDS: ReadonlySet<SpellTargetingDef['kind']> = new Set([
    'ally',
    'enemy',
    'allyDead',
    'area',
    'template',
]);

type Base = Omit<TargetingCtx, 'picked'>;

function resolveSkillWidened(
    targeting: SpellTargetingDef,
    { ps, caster, spell, map, live, mapCtx }: Base
): SpellTargetResolution | null {
    if (targeting.kind !== 'ally' && targeting.kind !== 'enemy') return null;

    const skill = spellTargetingFor(ps, caster.basicInfo.id, spell);

    if (skill.mode === 'all') {
        const all = sightedTargets(
            map,
            ps,
            caster,
            skillAllTargets(ps, caster, targeting.kind, map, spell.heals)
        );

        return all.length > 0
            ? { ok: true, targetIds: all }
            : fail(textRef('battleActions.spell.target.noTargets'));
    }

    if (live && skill.mode === 'area')
        return resolveSkillRadius(
            { map: live.map, participants: ps, caster, rules: live.rules },
            { side: targeting.kind, maxTargets: skill.maxTargets },
            {
                cell: mapCtx?.targetCell,
                range: targeting.range,
                heals: spell.heals,
            }
        );

    return null;
}

function pickedOrError(
    targeting: SpellTargetingDef,
    ctx: Base
): BattleParticipant[] | SpellTargetResolution {
    const { ps, caster, map, live, chosenIds, mapCtx } = ctx;

    // the other kinds take whoever they reach, the sent ids choose nobody
    const unseen = PICKED_KINDS.has(targeting.kind) ? mapCtx?.unseen : undefined;

    const chosen = [...new Set(chosenIds)].map((id) =>
        unseen?.has(id) ? undefined : findParticipant(ps, id)
    );

    if (chosen.some((p) => !p))
        return fail(TARGET_MISSING);

    const picked = chosen as BattleParticipant[];

    if (picked.some(isAirborne))
        return fail(textRef(API_ERRORS.TARGET_AIRBORNE));

    if (picked.some((p) => !canInteract(caster, p)))
        return fail(textRef(REJECT.targetOffMap));

    if (
        live &&
        'range' in targeting &&
        outOfRange(
            caster,
            picked,
            targeting.range,
            live.rules,
            gridOf(live.map)
        )
    )
        return fail(textRef('battleActions.spell.target.targetOutOfRange'));

    const hidden =
        map && PICKED_KINDS.has(targeting.kind)
            ? modeTargetHiddenText(map, caster, picked, ps)
            : null;

    if (hidden) return fail(hidden);

    if (
        map &&
        (targeting.kind === 'ally' || targeting.kind === 'enemy') &&
        picked.some((p) => !wallsAllowSight(map, caster, p))
    )
        return fail(textRef(REJECT.targetUnreachable));

    return picked;
}

function withoutOffMap(
    res: SpellTargetResolution,
    ps: BattleParticipant[],
    caster: BattleParticipant
): SpellTargetResolution {
    if (!res.ok) return res;

    return {
        ...res,
        targetIds: res.targetIds.filter((id) => {
            const p = ps.find((x) => x.basicInfo.id === id);

            return !p || canInteract(caster, p);
        }),
    };
}

function resolveRaw(
    ps: BattleParticipant[],
    caster: BattleParticipant,
    spell: SpellRef,
    targeting: SpellTargetingDef,
    chosenIds: string[],
    mapCtx?: SpellMapContext
): SpellTargetResolution {
    const live =
        mapCtx?.map && isMeasurable(caster)
            ? { map: mapCtx.map, rules: mapCtx.rules }
            : null;

    const base: Base = {
        ps,
        caster,
        spell,
        chosenIds,
        mapCtx,
        map: live?.map ?? null,
        live,
    };

    if (live && targeting.kind === 'template')
        return withoutOffMap(
            resolveTemplate(targeting, {
                ps,
                caster,
                map: live.map,
                aim: mapCtx?.targetCell,
                level: {
                    spellLevel: spell.level,
                    castLevel: mapCtx?.castLevel,
                },
                rules: live.rules,
                heals: spell.heals,
            }),
            ps,
            caster
        );

    const widened = resolveSkillWidened(targeting, base);

    if (widened) return widened;

    const picked = pickedOrError(targeting, base);

    if (!Array.isArray(picked)) return picked;

    const handler = KIND_HANDLERS[targeting.kind] as (
        t: SpellTargetingDef,
        c: TargetingCtx
    ) => SpellTargetResolution;

    return handler(targeting, { ...base, picked });
}

function stretched(
    targeting: SpellTargetingDef,
    ext: CastExtension | undefined
): SpellTargetingDef {
    if (!ext) return targeting;

    const withRange =
        ((ext.rangeMul ?? 1) > 1 || (ext.rangeAddFt ?? 0) > 0) &&
        'range' in targeting &&
        typeof targeting.range === 'number'
            ? { ...targeting, range: extendedRangeFeet(targeting.range, ext) }
            : targeting;

    return withRange.kind === 'template' && (ext.areaMul ?? 1) > 1
        ? { ...withRange, size: withRange.size * (ext.areaMul ?? 1) }
        : withRange;
}

const HOSTILE_KINDS = new Set(['enemy', 'area', 'template', 'allEnemies']);

function hostile(targeting: SpellTargetingDef): boolean {
    if (targeting.kind === 'area' || targeting.kind === 'template')
        return targeting.side !== 'ally';

    return HOSTILE_KINDS.has(targeting.kind);
}

export function pacifiedBlock(
    ps: BattleParticipant[],
    caster: BattleParticipant,
    targeting: SpellTargetingDef,
    targetIds: string[],
    map?: BattleMapConfig | null
): { state: string } | null {
    const marker = findEffectMarker(caster, 'no_hostile_spells');

    if (!marker) return null;

    const hitsEnemy = targetIds.some((id) => {
        const t = ps.find((p) => p.basicInfo.id === id);

        return !!t && isHostile(map, caster, t);
    });

    return hostile(targeting) || hitsEnemy
        ? { state: marker.effect.name }
        : null;
}

export function resolveSpellTargets(
    ps: BattleParticipant[],
    caster: BattleParticipant,
    spell: SpellRef,
    targeting: SpellTargetingDef,
    chosenIds: string[],
    mapCtx?: SpellMapContext
): SpellTargetResolution {
    const extra = upcastExtra(caster, spell, mapCtx);

    const reached = stretched(targeting, mapCtx?.extension);

    const widened =
        extra > 0 && (reached.kind === 'area' || reached.kind === 'template')
            ? { ...reached, maxTargets: reached.maxTargets + extra }
            : reached;

    const res = withoutWarded(
        resolveRaw(ps, caster, spell, widened, chosenIds, mapCtx),
        ps,
        caster,
        Math.max(spell.level, mapCtx?.castLevel ?? 0),
        mapCtx?.map
    );

    const charmers = conditionSourceIds(caster, 'charmed', ps);

    const calm = indifferentTowardIds(caster, ps);

    if (!res.ok || !(charmers.length || calm.length) || !hostile(targeting))
        return res;

    const targetIds = res.targetIds.filter(
        (id) => !charmers.includes(id) && !calm.includes(id)
    );

    if (targetIds.length === res.targetIds.length) return res;

    if (targetIds.length === 0)
        return fail(
            textRef(
                charmers.length
                    ? 'battleActions.spell.target.charmerHostile'
                    : 'battleActions.spell.target.indifferentHostile'
            )
        );

    if ('projectiles' in targeting && targeting.projectiles)
        return spreadProjectiles(
            [...new Set(targetIds)],
            targetIds,
            res.targetIds.length
        );

    return { ...res, targetIds };
}
