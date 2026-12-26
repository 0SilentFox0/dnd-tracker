import { TARGETING_BOUNDS } from '@/lib/constants/spells/spells';
import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import { castIdFor } from '@/lib/utils/battle/cast-tags';
import { feetToCells } from '@/lib/utils/battle/grid/areas/template';
import { cellDistance, gridOf } from '@/lib/utils/battle/grid/geometry';
import { centreCell } from '@/lib/utils/battle/grid/map/scene';
import { applyWeather } from '@/lib/utils/battle/map-ops/scene-ops';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import { targetingNumber } from '@/lib/utils/battle/spell/targeting/values';
import { disperseGas } from '@/lib/utils/battle/spell/zones/dissipate';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleMapEffect } from '@/lib/utils/spells/model/fields/map-effects';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellSensor,
} from '@/types/battle/grid';
import type { LogLine, TextArg } from '@/types/text';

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

type SpellFxLine =
    | 'noFog'
    | 'weatherChanged'
    | 'zonesDispersed'
    | 'tokensSensed'
    | 'sensorPlaced';

type EffectOf<K extends BattleMapEffect['kind']> = Extract<
    BattleMapEffect,
    { kind: K }
>;

function holderOf(
    anchor: SpellSensor['anchor'],
    participants: readonly BattleParticipant[]
): BattleParticipant | undefined {
    return 'participantId' in anchor
        ? participants.find((p) => p.basicInfo.id === anchor.participantId)
        : undefined;
}

function radiusOf(
    feet: number | { formula: string } | undefined,
    { caster, rules, visionRadius }: SpellMapEffectsInput
): number {
    return feet === undefined
        ? visionRadius
        : feetToCells(
              targetingNumber(feet, caster, TARGETING_BOUNDS.range),
              rules
          );
}

function disperseAt(
    map: BattleMapConfig,
    effect: EffectOf<'disperseZones'>,
    input: SpellMapEffectsInput
) {
    const anchor = anchorOf(effect.at, input);

    if (!anchor) return null;

    const at =
        'cell' in anchor
            ? anchor.cell
            : holderOf(anchor, input.participants)?.battleData.position;

    return at ? disperseGas(map, at, radiusOf(effect.radiusFeet, input)) : null;
}

/** The creatures the spell tracks, and how many of them stand within its radius now. */
function trackedTokens(
    map: BattleMapConfig,
    effect: EffectOf<'showTokens'>,
    sensor: Pick<SpellSensor, 'anchor' | 'radius'>,
    { map: seenOn, spell, caster, participants, rules }: SpellMapEffectsInput
): { tokenIds: string[]; sensed: number } {
    const tracked = participants.filter(
        (p) =>
            p.basicInfo.id !== caster.basicInfo.id &&
            matchesTargetFilter(
                p,
                effect.filter,
                { spellLevel: spell.level },
                rules,
                { caster, map: seenOn }
            )
    );

    const grid = gridOf(map);

    const holder = holderOf(sensor.anchor, participants);

    const centre =
        'cell' in sensor.anchor
            ? sensor.anchor.cell
            : holder?.battleData.position
              ? centreCell(holder, grid)
              : null;

    const sensed = tracked.filter((p) => {
        const at = p.battleData.position;

        return (
            !!centre && !!at && cellDistance(centre, at, grid) <= sensor.radius
        );
    });

    return {
        tokenIds: tracked.map((p) => p.basicInfo.id),
        sensed: sensed.length,
    };
}

function sightSensor(
    effect: EffectOf<'revealFog' | 'remoteSensor'>,
    { caster }: SpellMapEffectsInput
) {
    return {
        kind: 'sight' as const,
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
    };
}

function withSensor(
    map: BattleMapConfig,
    baseId: string,
    sensor: SpellSensor
): BattleMapConfig {
    let n = 0;

    while (map.sensors?.[`${baseId}#sensor${n}`]) n += 1;

    return {
        ...map,
        sensors: { ...map.sensors, [`${baseId}#sensor${n}`]: sensor },
    };
}

export function spellMapEffects(input: SpellMapEffectsInput): {
    map: BattleMapConfig | null;
    messages: LogLine[];
} {
    const { map, effects, spell, caster, round } = input;

    const messages: LogLine[] = [];

    if (effects.length === 0) return { map: null, messages };

    const line = (key: SpellFxLine, params: Record<string, TextArg> = {}) =>
        textRef(`battleLog.spellFx.${key}`, { spell: spell.name, ...params });

    if (!map) return { map: null, messages: [line('noFog')] };

    let next = map;

    const casterId = caster.basicInfo.id;

    const baseId =
        input.concentrationOf?.castId ??
        castIdFor(casterId, spell.id, round, 0);

    for (const effect of effects) {
        if (effect.kind === 'setWeather') {
            next = applyWeather(
                next,
                effect.weather === 'clear' ? null : effect.weather
            );
            messages.push(
                line('weatherChanged', {
                    weather: dynamicTextRef(
                        `battleCommon.weather.${effect.weather}`
                    ),
                })
            );

            continue;
        }

        if (effect.kind === 'disperseZones') {
            const dispersed = disperseAt(next, effect, input);

            if (dispersed) next = dispersed.map;

            messages.push(
                line('zonesDispersed', { cells: dispersed?.cells ?? 0 })
            );

            continue;
        }

        const anchor = anchorOf(effect.at, input);

        if (!anchor) {
            messages.push(line('noFog'));

            continue;
        }

        const untilRound =
            round +
            targetingNumber(
                effect.rounds,
                caster,
                TARGETING_BOUNDS.zoneRounds
            ) -
            1;

        const base = {
            casterId,
            spellId: spell.id,
            spellName: spell.name,
            anchor,
            radius: radiusOf(effect.radiusFeet, input),
            untilRound,
            ...(input.concentrationOf && {
                concentrationOf: input.concentrationOf,
            }),
        };

        if (effect.kind === 'showTokens') {
            const { tokenIds, sensed } = trackedTokens(
                next,
                effect,
                base,
                input
            );

            next = withSensor(next, baseId, {
                ...base,
                kind: 'tokens',
                tokenIds,
            });
            messages.push(line('tokensSensed', { count: sensed }));

            continue;
        }

        next = withSensor(next, baseId, {
            ...base,
            ...sightSensor(effect, input),
        });
        messages.push(line('sensorPlaced'));
    }

    return { map: next === map ? null : next, messages };
}
