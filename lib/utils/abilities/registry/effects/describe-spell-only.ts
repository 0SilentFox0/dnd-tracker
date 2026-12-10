import { conditionKeySegment } from '../labels';

import { describeTrigger } from '@/lib/utils/abilities/registry/triggers';
import { castLabel } from '@/lib/utils/abilities/schema/cast-value-guard';
import { durationSeg, seg, type Segment } from '@/lib/utils/abilities/segments';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

type SpellOnly = Extract<
    SpellEffect,
    {
        kind:
            | 'inputDice'
            | 'grantCast'
            | 'hitRider'
            | 'grantAbility'
            | 'anchoredZone'
            | 'burst'
            | 'moveSummon'
            | 'summonInline'
            | 'transform'
            | 'naturalWeapon'
            | 'weaponOverride'
            | 'grantSpell'
            | 'phantom'
            | 'interruptCast'
            | 'sheetEffect'
            | 'askDm'
            | 'suppressConditions'
            | 'moveSelf'
            | 'teleportSelf'
            | 'createTerrain'
            | 'revealFog'
            | 'remoteSensor'
            | 'showTokens'
            | 'setWeather'
            | 'disperseZones'
            | 'worldTravel'
            | 'chooseOne';
    }
>;

const SPELL_ONLY_KINDS = new Set([
    'inputDice',
    'grantCast',
    'hitRider',
    'grantAbility',
    'anchoredZone',
    'burst',
    'moveSummon',
    'summonInline',
    'transform',
    'naturalWeapon',
    'weaponOverride',
    'grantSpell',
    'phantom',
    'interruptCast',
    'sheetEffect',
    'askDm',
    'suppressConditions',
    'moveSelf',
    'teleportSelf',
    'createTerrain',
    'revealFog',
    'remoteSensor',
    'showTokens',
    'setWeather',
    'disperseZones',
    'worldTravel',
    'chooseOne',
]);

export const isSpellOnlyEffect = (e: { kind: string }): e is SpellOnly =>
    SPELL_ONLY_KINDS.has(e.kind);

type NumOrFormula = number | { formula: string };

const amountOf = (v: NumOrFormula): string | number =>
    typeof v === 'number' ? v : v.formula;

const yn = (v: unknown) => (v ? 'yes' : 'no');

const list = (
    effects: readonly SpellEffect[],
    describe: (e: SpellEffect) => Segment[],
    sep = ', '
) => ({ join: sep, items: effects.flatMap(describe) });

type Terrain = Extract<SpellEffect, { kind: 'createTerrain' }>;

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

export function describeSpellOnly(
    effect: SpellOnly,
    describe: (e: SpellEffect) => Segment[]
): Segment[] {
    switch (effect.kind) {
        case 'inputDice':
            return [
                seg('summary.spellOnly.inputDice', {
                    max: effect.max,
                    label: effect.label,
                }),
            ];

        case 'grantCast':
            return [
                seg('summary.spellOnly.grantCast', {
                    label: effect.label,
                    cost: seg(`summary.spellOnly.cost.${effect.cost}`),
                    hasUses: yn(effect.uses),
                    uses: effect.uses ?? 0,
                    hasMove: yn(effect.moveFeet),
                    moveFeet: effect.moveFeet ?? 0,
                    rounds: durationSeg(effect.duration.rounds),
                }),
            ];

        case 'hitRider':
            return [
                seg('summary.spellOnly.hitRider', {
                    charges: effect.charges,
                    dice: effect.extraDice,
                    type: effect.damageType,
                    attack: seg(
                        `summary.spellOnly.attack.${effect.attackKind}`
                    ),
                    consumeOnMiss: yn(effect.consumeOnMiss),
                    hasSave: yn(effect.save),
                    ability: effect.save?.ability ?? '',
                    onFail: effect.save
                        ? list(effect.save.onFail, describe)
                        : '',
                }),
            ];

        case 'grantAbility':
            return [
                seg('summary.spellOnly.grantAbility', {
                    name: effect.ability.name,
                    rounds: durationSeg(effect.duration.rounds),
                    target: seg(
                        `summary.spellOnly.grantTarget.${effect.target}`
                    ),
                    when: {
                        join: ' ',
                        items: describeTrigger(effect.ability.trigger),
                    },
                    effects: list(effect.ability.effects, describe),
                }),
            ];

        case 'anchoredZone':
            return [
                seg('summary.spellOnly.anchoredZone', {
                    radius:
                        typeof effect.radiusFeet === 'number'
                            ? effect.radiusFeet
                            : `{${effect.radiusFeet.cast}}`,
                    side: seg(`summary.spellOnly.side.${effect.side}`),
                    excludeBearer: yn(effect.excludeBearer),
                    rounds: durationSeg(effect.duration.rounds),
                    hasEnter: yn(effect.onEnter),
                    enter: effect.onEnter
                        ? list(effect.onEnter.effects, describe)
                        : '',
                    hasTurnStart: yn(effect.onTurnStart),
                    turnStart: effect.onTurnStart
                        ? list(effect.onTurnStart.effects, describe)
                        : '',
                    endsOutside: yn(effect.endsWhenStartOutside),
                    suppress: yn(effect.suppress),
                }),
            ];

        case 'burst':
            return [
                seg('summary.spellOnly.burst', {
                    centre: effect.centre ?? 'target',
                    radius: effect.radiusFeet,
                    dice: effect.dice,
                    hasSave: yn(effect.trigger.save),
                    ability: effect.trigger.save?.ability ?? '',
                    effects: list(effect.trigger.effects, describe),
                }),
            ];

        case 'moveSummon':
            return [seg('summary.spellOnly.moveSummon', { feet: effect.feet })];

        case 'summonInline':
            return [
                seg('summary.spellOnly.summonInline', {
                    count:
                        typeof effect.count === 'number'
                            ? effect.count
                            : seg('summary.spellOnly.abilityMod', {
                                  ability: effect.count.ability,
                              }),
                    name: effect.name,
                    hp:
                        effect.hp === null
                            ? seg('summary.spellOnly.item')
                            : seg('summary.spellOnly.hp', { hp: effect.hp }),
                    ac:
                        effect.ac === 'spellDc'
                            ? seg('summary.spellOnly.acSpellDc')
                            : seg('summary.text', { value: effect.ac }),
                    rounds: durationSeg(effect.duration.rounds),
                    multiattack: effect.multiattack ?? 0,
                    abilityCount: effect.abilities?.length ?? 0,
                    hasScaling: yn(
                        effect.scaling && Object.keys(effect.scaling).length
                    ),
                    hasUpcast: yn(effect.upcastEvery),
                    upcastEvery: effect.upcastEvery ?? 0,
                    upcastCount: effect.upcastCount ?? 1,
                    hasAura: yn(effect.aura),
                    auraRadius: effect.aura?.radiusFeet ?? 0,
                    auraAttack: yn(
                        effect.aura?.onEnter?.attack ||
                            effect.aura?.onTurnStart?.attack
                    ),
                }),
            ];

        case 'transform':
            return [
                seg('summary.spellOnly.transform', {
                    rounds: durationSeg(effect.duration.rounds),
                    hasMenu: yn(effect.options),
                    count: effect.options?.length ?? 0,
                    picks: yn(effect.pick),
                    type: effect.pick?.creatureType ?? '',
                    capKind:
                        typeof effect.pick?.maxCr === 'number'
                            ? 'fixed'
                            : (effect.pick?.maxCr ?? 'targetLevel'),
                    cap:
                        typeof effect.pick?.maxCr === 'number'
                            ? effect.pick.maxCr
                            : 0,
                    perTarget: yn(effect.perTarget),
                    tempHp: yn(effect.hpMode === 'tempHp'),
                }),
            ];

        case 'naturalWeapon':
            return [
                seg('summary.spellOnly.naturalWeapon', {
                    name: effect.attack.name,
                    dice: effect.attack.damageDice,
                    type: effect.attack.damageType,
                    rounds: durationSeg(effect.duration.rounds),
                    target: seg(
                        `summary.spellOnly.grantTarget.${effect.target}`
                    ),
                }),
            ];

        case 'weaponOverride':
            return [
                seg('summary.spellOnly.weaponOverride', {
                    applies: seg(
                        `summary.spellOnly.weaponAppliesTo.${effect.appliesTo}`
                    ),
                    rounds: durationSeg(effect.duration.rounds),
                    target: seg(
                        `summary.spellOnly.grantTarget.${effect.target}`
                    ),
                }),
            ];

        case 'grantSpell':
            return [
                seg('summary.spellOnly.grantSpell', {
                    maxLevel: effect.maxLevel,
                    rounds: durationSeg(effect.duration.rounds),
                }),
            ];

        case 'phantom':
            return [seg('summary.spellOnly.phantom')];

        case 'interruptCast':
            return [seg('summary.spellOnly.interruptCast')];

        case 'sheetEffect':
            return [
                seg('summary.spellOnly.sheetEffect', {
                    amount:
                        typeof effect.duration.amount === 'number'
                            ? effect.duration.amount
                            : effect.duration.amount.formula,
                    unit: effect.duration.unit,
                    rest: effect.restBenefit ? 'yes' : 'no',
                    heal: effect.heal ?? 'none',
                }),
            ];

        case 'askDm':
            return [seg('summary.spellOnly.askDm')];

        case 'moveSelf':
            return [seg('summary.spellOnly.moveSelf', { to: effect.to })];

        case 'teleportSelf':
            return [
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
                              condition: conditionKeySegment(effect.departCondition),
                          }),
                      ]
                    : []),
            ];

        case 'createTerrain':
            return [
                seg('summary.spellOnly.createTerrain', {
                    terrain: seg(`summary.spellOnly.terrain.${effect.terrain}`),
                    shape: seg(`summary.spellOnly.shape.${effect.shape}`),
                    cells: effect.cells,
                    rounds: durationSeg(effect.rounds),
                    hasExtras: yn(terrainExtras(effect).length),
                    extras: { join: '; ', items: terrainExtras(effect) },
                }),
            ];

        case 'suppressConditions':
            return [
                seg('summary.spellOnly.suppressConditions', {
                    conditions: effect.conditions.join(', '),
                    rounds: durationSeg(effect.rounds),
                    immune: yn(effect.immune),
                }),
            ];

        case 'revealFog':
            return [
                seg('summary.spellOnly.revealFog', {
                    radius: amountOf(effect.radiusFeet),
                    rounds: durationSeg(effect.rounds),
                }),
            ];

        case 'remoteSensor':
            return [
                seg('summary.spellOnly.remoteSensor', {
                    hasRadius: yn(effect.radiusFeet),
                    radius: effect.radiusFeet ? amountOf(effect.radiusFeet) : 0,
                    rounds: durationSeg(effect.rounds),
                    hasMove: yn(effect.move),
                    feet: effect.move ? amountOf(effect.move.feet) : 0,
                    by: effect.move?.by ?? 'action',
                }),
            ];

        case 'showTokens':
            return [
                seg('summary.spellOnly.showTokens', {
                    radius: amountOf(effect.radiusFeet),
                    rounds: durationSeg(effect.rounds),
                }),
            ];

        case 'setWeather':
            return [
                seg('summary.spellOnly.setWeather', {
                    weather: seg(`summary.spellOnly.weather.${effect.weather}`),
                }),
            ];

        case 'disperseZones':
            return [
                seg('summary.spellOnly.disperseZones', {
                    radius: amountOf(effect.radiusFeet),
                }),
            ];

        case 'worldTravel':
            return [
                seg('summary.spellOnly.worldTravel', {
                    companions: effect.companions,
                }),
            ];

        case 'chooseOne':
            return [
                seg('summary.spellOnly.chooseOne', {
                    options: list(effect.options, describe, ' / '),
                }),
            ];
    }
}
