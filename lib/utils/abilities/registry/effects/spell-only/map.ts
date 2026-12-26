import {
    type SpellDescribers,
    type SpellEffectOf,
    yn,
} from './kit';

import { typedConditionLabel } from '@/lib/utils/abilities/registry/labels';
import { castLabel } from '@/lib/utils/abilities/schema/cast-value-guard';
import { durationSeg, seg, type Segment } from '@/lib/utils/abilities/segments';

type NumOrFormula = number | { formula: string };

const amountOf = (v: NumOrFormula): string | number =>
    typeof v === 'number' ? v : v.formula;

type Terrain = SpellEffectOf<'createTerrain'>;

const typeList = (types?: string[]) => (types?.length ? types.join('/') : '');

function terrainExtras(t: Terrain): Segment[] {
    const out: Segment[] = [];

    if (t.blocksSight === false) out.push(seg('summary.spellOnly.terrainTransparent'));

    if (t.blocksFire) out.push(seg('summary.spellOnly.terrainBlocksFire'));

    if (t.cover)
        out.push(
            seg('summary.spellOnly.terrainCover', {
                cover: seg(`summary.spellOnly.cover.${t.cover}`),
            })
        );

    if (t.segment)
        out.push(
            seg('summary.spellOnly.terrainSegments', {
                feet: t.segment.feet,
                ac: t.segment.ac,
                hp: t.segment.hp.formula,
                hasVulnerable: yn(t.segment.vulnerable),
                vulnerable: typeList(t.segment.vulnerable),
                hasResistant: yn(t.segment.resistant),
                resistant: typeList(t.segment.resistant),
                hasImmune: yn(t.segment.immune),
                immune: typeList(t.segment.immune),
            })
        );

    return out;
}

/** Effects on the map, on the ones who move over it and on the world map. */
export const MAP_DESCRIBERS: SpellDescribers<
    | 'moveSummon'
    | 'moveSelf'
    | 'teleportSelf'
    | 'createTerrain'
    | 'revealFog'
    | 'remoteSensor'
    | 'showTokens'
    | 'setWeather'
    | 'disperseZones'
    | 'worldTravel'
> = {
    moveSummon: (effect) => [seg('summary.spellOnly.moveSummon', { feet: effect.feet })],

    moveSelf: (effect) => [seg('summary.spellOnly.moveSelf', { to: effect.to })],

    teleportSelf: (effect) => [
        effect.feet !== undefined
            ? seg('summary.spellOnly.teleportSelfRange', {
                  feet: castLabel(effect.feet),
              })
            : seg('summary.spellOnly.teleportSelf'),
        ...(effect.passenger
            ? [seg('summary.spellOnly.teleportSelfPassenger')]
            : []),
        ...(effect.departCondition
            ? [
                  seg('summary.spellOnly.teleportSelfDepart', {
                      condition: typedConditionLabel(effect.departCondition),
                  }),
              ]
            : []),
    ],

    createTerrain: (effect) => [
        seg('summary.spellOnly.createTerrain', {
            terrain: seg(`summary.spellOnly.terrain.${effect.terrain}`),
            shape: seg(`summary.spellOnly.shape.${effect.shape}`),
            cells: effect.cells,
            rounds: durationSeg(effect.rounds),
            hasExtras: yn(terrainExtras(effect).length),
            extras: { join: '; ', items: terrainExtras(effect) },
        }),
    ],

    revealFog: (effect) => [
        seg('summary.spellOnly.revealFog', {
            radius: amountOf(effect.radiusFeet),
            rounds: durationSeg(effect.rounds),
        }),
    ],

    remoteSensor: (effect) => [
        seg('summary.spellOnly.remoteSensor', {
            hasRadius: yn(effect.radiusFeet),
            radius: effect.radiusFeet ? amountOf(effect.radiusFeet) : 0,
            rounds: durationSeg(effect.rounds),
            hasMove: yn(effect.move),
            feet: effect.move ? amountOf(effect.move.feet) : 0,
            by: effect.move?.by ?? 'action',
        }),
    ],

    showTokens: (effect) => [
        seg('summary.spellOnly.showTokens', {
            radius: amountOf(effect.radiusFeet),
            rounds: durationSeg(effect.rounds),
        }),
    ],

    setWeather: (effect) => [
        seg('summary.spellOnly.setWeather', {
            weather: seg(`summary.spellOnly.weather.${effect.weather}`),
        }),
    ],

    disperseZones: (effect) => [
        seg('summary.spellOnly.disperseZones', {
            radius: amountOf(effect.radiusFeet),
        }),
    ],

    worldTravel: (effect) => [
        seg('summary.spellOnly.worldTravel', {
            companions: effect.companions,
        }),
    ],
};
