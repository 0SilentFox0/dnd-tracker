import { conditionSourceIds } from '@/lib/utils/battle/conditions/query';
import { wallsAllowSight } from '@/lib/utils/battle/grid/sight';
import {
    participantSize,
    sizeWithin,
} from '@/lib/utils/battle/participant/size';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    GRAPPLED_BY_CASTER,
    type SpellTargetFilter,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const norm = (s: string) => s.trim().toLowerCase();

export function matchesTargetFilter(
    p: BattleParticipant,
    filter: SpellTargetFilter | undefined,
    level: { spellLevel: number; castLevel?: number },
    rules?: Pick<Ruleset, 'system'>,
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
    } = filter;

    const type = p.abilities.creatureType;

    if (
        creatureTypes &&
        (!type || !creatureTypes.some((t) => norm(t) === norm(type)))
    )
        return false;

    if (
        excludeCreatureTypes &&
        type &&
        excludeCreatureTypes.some((t) => norm(t) === norm(type))
    )
        return false;

    if (sizes && !sizeWithin(participantSize(p, rules), sizes)) return false;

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
        !wallsAllowSight(scene.map, scene.caster, p)
    )
        return false;

    if (tags) {
        const has = rules && ruleSystemOf(rules).magic.targetHasTag;

        if (!has || !tags.some((t) => has(p, t))) return false;
    }

    if (maxCr !== undefined || maxCrPerLevel !== undefined) {
        const cr = p.abilities.cr;

        const steps =
            level.castLevel === undefined || !rules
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

    if (movement === 'fly' && !((p.battleData.movement?.fly ?? 0) > 0))
        return false;

    return true;
}
