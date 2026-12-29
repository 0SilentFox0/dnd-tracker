import { textRef } from '@/lib/i18n/translate/text-ref';
import type { CastPlan } from '@/lib/server/battles/mutations/spell/cast-types';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { FOG_DEFAULT_VISION_RADIUS } from '@/lib/utils/battle/fog/constants';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import {
    flatEffects,
    isDamageEffect,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import { spellMapEffects } from '@/lib/utils/battle/spell/map-effects';
import {
    castingAbilityOf,
    spellSaveDc,
} from '@/lib/utils/battle/spell/numbers/save-dc';
import { spellTerrainEffects } from '@/lib/utils/battle/spell/terrain-effects';
import { tagCastCarried } from '@/lib/utils/battle/spell/zones/carry';
import { burnByCast } from '@/lib/utils/battle/spell/zones/dissipate';
import {
    spellZoneHazard,
    zoneIdOf,
} from '@/lib/utils/battle/spell/zones/hazard';
import type { CastSpellResult } from '@/lib/utils/battle/types/spell-process';
import {
    battleMapEffectsOf,
    worldTravelOf,
} from '@/lib/utils/spells/model/execution';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

/** What the cast leaves on the map, in order: its zone, created terrain, fog and light effects, then what its fire burns away. */
export function applyCastToMap(
    plan: CastPlan,
    result: CastSpellResult,
    participants: BattleParticipant[],
    rng: Rng
): {
    order: BattleParticipant[];
    map: BattleMapConfig | null | undefined;
    lines: LogLine[];
} {
    const { ctx, spell, caster, resolution, castLevel } = plan;

    const { rules, map } = ctx.meta;

    const { cells, centre, targetIds } = resolution;

    const { grant } = plan.source;

    const round = ctx.scene.round;

    const concentrationOf = result.concentration;

    const dc =
        grant?.dc ??
        spellSaveDc(
            rules,
            caster,
            castingAbilityOf(caster, spell.id, grant?.dcAbility)
        );

    const { zoneKey } = plan.deps;

    const zoneMap = spellZoneHazard({
        zoneKey,
        map,
        spell,
        cells,
        round,
        spellDamage: result.spellDamage,
        concentrationOf,
        casterId: caster.basicInfo.id,
        caster,
        dc,
        dice: result.spellDice,
        centre,
        castKey: concentrationOf?.castId,
        castLevel,
    });

    const zoneId = zoneIdOf(
        caster.basicInfo.id,
        spell,
        round,
        zoneKey,
        concentrationOf?.castId
    );

    const order = zoneMap?.spellZones?.[zoneId]?.move?.carry
        ? tagCastCarried(participants, plan.order, targetIds, zoneId)
        : participants;

    const terrainMap =
        spellTerrainEffects({
            zoneKey,
            map: zoneMap ?? map,
            effects: spell.definition.effects.filter(
                (e) => e.kind === 'createTerrain'
            ),
            spell,
            caster,
            participants: order,
            targetIds,
            cells,
            round,
            concentrationOf,
            dc,
            cellFeet: cellFeetOf(rules),
            castLevel,
        }) ?? zoneMap;

    const mapEffects = spellMapEffects({
        map: terrainMap ?? map,
        effects: battleMapEffectsOf(spell.definition, plan.data.optionIndex),
        spell,
        caster,
        participants: order,
        targetIds,
        centre,
        round,
        concentrationOf,
        rules,
        visionRadius:
            ctx.meta.mapState?.fog?.visionRadius ?? FOG_DEFAULT_VISION_RADIUS,
    });

    const changed = mapEffects.map ?? terrainMap;

    const burned = burnByFire(plan, changed ?? map, order, rng);

    return {
        order: burned?.participants ?? order,
        map: burned?.map ?? changed,
        lines: [
            ...mapEffects.messages,
            ...(burned?.messages ?? []),
            ...travelOnlyLines(plan),
        ],
    };
}

function burnByFire(
    { ctx, spell, resolution }: CastPlan,
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    rng: Rng
): ReturnType<typeof burnByCast> | null {
    const dealsFire = flatEffects(spell.definition.effects).some(
        (e) => isDamageEffect(e) && 'damageType' in e && e.damageType === 'fire'
    );

    if (!map || !dealsFire) return null;

    return burnByCast({
        map,
        participants,
        cells: resolution.cells,
        targetIds: resolution.targetIds,
        ctx: { round: ctx.scene.round, rng, rules: ctx.meta.rules },
    });
}

const travelOnlyLines = ({ spell }: CastPlan): LogLine[] =>
    worldTravelOf(spell.definition) &&
    spell.definition.effects.every((e) => e.kind === 'worldTravel')
        ? [
              textRef('battleLog.spellFx.outOfBattleOnly', {
                  spell: spell.name,
              }),
          ]
        : [];
