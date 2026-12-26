import {
    type CreatureSize,
    MONSTER_SIZES,
} from '@/lib/constants/content/monster';
import { GRAPPLED_BY_CASTER } from '@/lib/constants/spells/spells';
import { wornArmorCategory } from '@/lib/utils/artifacts/worn-armor';
import { conditionSourceIds } from '@/lib/utils/battle/conditions/query';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { canFly } from '@/lib/utils/battle/grid/movement/movement-modes';
import { wallsAllowSight } from '@/lib/utils/battle/grid/reach/sight';
import {
    creatureTypeIn,
    creatureTypeOf,
} from '@/lib/utils/battle/participant/creature-type';
import {
    participantSize,
    sizeIndex,
    sizeWithin,
} from '@/lib/utils/battle/participant/size';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SpellTargetFilter } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

/** Resolves `max: 'belowCaster'` to the size one step under the caster's; undefined = nothing is small enough */
function sizeRange(
    sizes: NonNullable<SpellTargetFilter['sizes']>,
    caster: BattleParticipant | undefined,
    rules: Pick<Ruleset, 'system'>
): { min?: CreatureSize; max?: CreatureSize } | undefined {
    if (sizes.max !== 'belowCaster') return { min: sizes.min, max: sizes.max };

    if (!caster) return { min: sizes.min };

    const below = MONSTER_SIZES[sizeIndex(participantSize(caster, rules)) - 1];

    return below ? { min: sizes.min, max: below } : undefined;
}

export function matchesTargetFilter(
    p: BattleParticipant,
    filter: SpellTargetFilter | undefined,
    level: { spellLevel: number; castLevel?: number },
    rules: Pick<Ruleset, 'system'>,
    scene?: { caster?: BattleParticipant; map?: BattleMapConfig | null }
): boolean {
    if (!filter) return true;

    const {
        creatureTypes,
        tags,
        maxCr,
        maxCrPerLevel,
        movement,
        sizes,
        conditions,
        excludeCreatureTypes,
        requiresLineOfSight,
        unarmored,
    } = filter;

    if (unarmored && wornArmorCategory(p) !== 'none') return false;

    const type = creatureTypeOf(p);

    if (creatureTypes && !creatureTypeIn(creatureTypes, type)) return false;

    if (excludeCreatureTypes && creatureTypeIn(excludeCreatureTypes, type))
        return false;

    if (sizes) {
        const range = sizeRange(sizes, scene?.caster, rules);

        if (!range || !sizeWithin(participantSize(p, rules), range))
            return false;
    }

    if (
        conditions &&
        !conditions.some((key) =>
            key === GRAPPLED_BY_CASTER
                ? !!scene?.caster &&
                  conditionSourceIds(p, 'grappled').includes(
                      scene.caster.basicInfo.id
                  )
                : !!findEffectMarker(p, key)
        )
    )
        return false;

    if (
        requiresLineOfSight &&
        scene?.caster &&
        !wallsAllowSight(scene.map, scene.caster, p, cellFeetOf(rules))
    )
        return false;

    if (tags) {
        const has = ruleSystemOf(rules).magic.targetHasTag;

        if (!has || !tags.some((t) => has(p, t))) return false;
    }

    if (maxCr !== undefined || maxCrPerLevel !== undefined) {
        const cr = p.abilities.cr;

        const steps =
            level.castLevel === undefined
                ? 0
                : ruleSystemOf(rules).magic.upcast.steps(
                      level.spellLevel,
                      level.castLevel
                  );

        if (
            cr === undefined ||
            cr > (maxCr ?? 0) + (maxCrPerLevel ?? 0) * steps
        )
            return false;
    }

    if (movement === 'fly' && !canFly(p)) return false;

    return true;
}
