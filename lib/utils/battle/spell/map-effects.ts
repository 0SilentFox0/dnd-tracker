import { TARGETING_BOUNDS } from '@/lib/constants/spells';
import { dynamicTextRef, textRef } from '@/lib/i18n/text-ref';
import { castIdFor } from '@/lib/utils/battle/concentration';
import { cellDistance, gridOf } from '@/lib/utils/battle/grid/geometry';
import { centreCell } from '@/lib/utils/battle/grid/map-scene';
import { feetToCells } from '@/lib/utils/battle/grid/template';
import { applyWeather } from '@/lib/utils/battle/map-ops/scene-ops';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import { targetingNumber } from '@/lib/utils/battle/spell/targeting/values';
import { disperseGas } from '@/lib/utils/battle/spell/zone-dissipate';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleMapEffect } from '@/lib/utils/spells/model/map-effects';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellSensor,
} from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export interface SpellMapEffectsInput {
    map: BattleMapConfig | null | undefined;
    effects: readonly BattleMapEffect[];
    spell: CastableSpell;
    caster: BattleParticipant;
    participants: readonly BattleParticipant[];
    targetIds: readonly string[];
    centre?: GridPoint;
    round: number;
    concentrationOf?: SpellSensor['concentrationOf'];
    rules: Ruleset;
    visionRadius: number;
}

function anchorOf(
    at: 'aim' | 'caster' | 'target',
    { caster, targetIds, centre }: SpellMapEffectsInput
): SpellSensor['anchor'] | null {
    if (at === 'caster') return { participantId: caster.basicInfo.id };

    if (at === 'target')
        return targetIds[0] ? { participantId: targetIds[0] } : null;

    return centre ? { cell: centre } : null;
}

export function spellMapEffects(input: SpellMapEffectsInput): {
    map: BattleMapConfig | null;
    messages: LogLine[];
} {
    const { map, effects, spell, caster, participants, round, rules } = input;

    const messages: LogLine[] = [];

    if (effects.length === 0) return { map: null, messages };

    if (!map) return { map: null, messages: [textRef('battleLog.spellFx.noFog', { spell: spell.name })] };

    let next = map;

    const casterId = caster.basicInfo.id;

    const baseId =
        input.concentrationOf?.castId ??
        castIdFor(casterId, spell.id, round, 0);

    const radiusOf = (feet: number | { formula: string } | undefined) =>
        feet === undefined
            ? input.visionRadius
            : feetToCells(
                  targetingNumber(feet, caster, TARGETING_BOUNDS.range),
                  rules
              );

    const place = (sensor: SpellSensor) => {
        let n = 0;

        while (next.sensors?.[`${baseId}#sensor${n}`]) n += 1;

        next = {
            ...next,
            sensors: { ...next.sensors, [`${baseId}#sensor${n}`]: sensor },
        };
    };

    for (const effect of effects) {
        if (effect.kind === 'setWeather') {
            next = applyWeather(
                next,
                effect.weather === 'clear' ? null : effect.weather
            );
            messages.push(
                textRef('battleLog.spellFx.weatherChanged', {
                    spell: spell.name,
                    weather: dynamicTextRef(
                        `battleCommon.weather.${effect.weather}`
                    ),
                })
            );

            continue;
        }

        const anchor = anchorOf(effect.at, input);

        if (effect.kind === 'disperseZones') {
            const holder =
                anchor && 'participantId' in anchor
                    ? participants.find(
                          (p) => p.basicInfo.id === anchor.participantId
                      )
                    : undefined;

            const at =
                anchor && 'cell' in anchor
                    ? anchor.cell
                    : holder?.battleData.position;

            const dispersed = at
                ? disperseGas(
                      next,
                      at,
                      radiusOf(effect.radiusFeet)
                  )
                : null;

            if (dispersed) next = dispersed.map;

            messages.push(
                textRef('battleLog.spellFx.zonesDispersed', {
                    spell: spell.name,
                    cells: dispersed?.cells ?? 0,
                })
            );

            continue;
        }

        if (!anchor) {
            messages.push(textRef('battleLog.spellFx.noFog', { spell: spell.name }));

            continue;
        }

        const untilRound =
            round +
            targetingNumber(effect.rounds, caster, TARGETING_BOUNDS.zoneRounds) -
            1;

        const base = {
            casterId,
            spellId: spell.id,
            spellName: spell.name,
            anchor,
            radius: radiusOf(effect.radiusFeet),
            untilRound,
            ...(input.concentrationOf && {
                concentrationOf: input.concentrationOf,
            }),
        };

        if (effect.kind === 'showTokens') {
            const tokenIds = participants
                .filter(
                    (p) =>
                        p.basicInfo.id !== casterId &&
                        matchesTargetFilter(
                            p,
                            effect.filter,
                            { spellLevel: spell.level },
                            rules,
                            { caster, map }
                        )
                )
                .map((p) => p.basicInfo.id);

            const grid = gridOf(next);

            const anchorHolder =
                'participantId' in anchor
                    ? participants.find(
                          (p) => p.basicInfo.id === anchor.participantId
                      )
                    : undefined;

            const centre =
                'cell' in anchor
                    ? anchor.cell
                    : anchorHolder?.battleData.position
                      ? centreCell(anchorHolder, grid)
                      : null;

            const sensed = tokenIds.filter((id) => {
                const at = participants.find((p) => p.basicInfo.id === id)
                    ?.battleData.position;

                return (
                    !!centre &&
                    !!at &&
                    cellDistance(centre, at, grid) <= base.radius
                );
            });

            place({ ...base, kind: 'tokens', tokenIds });
            messages.push(
                textRef('battleLog.spellFx.tokensSensed', {
                    spell: spell.name,
                    count: sensed.length,
                })
            );

            continue;
        }

        place({
            ...base,
            kind: 'sight',
            ...(effect.kind === 'remoteSensor' && {
                eye: true as const,
                ...(effect.move && {
                    move: {
                        feet: targetingNumber(
                            effect.move.feet,
                            caster,
                            TARGETING_BOUNDS.range
                        ),
                        by: effect.move.by,
                    },
                }),
            }),
        });
        messages.push(
            textRef('battleLog.spellFx.sensorPlaced', { spell: spell.name })
        );
    }

    return { map: next === map ? null : next, messages };
}
