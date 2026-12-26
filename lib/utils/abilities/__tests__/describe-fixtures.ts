import { vi } from 'vitest';

import { CONDITION_REGISTRY } from '../registry/condition-fields';
import { EFFECT_REGISTRY } from '../registry/effects';
import { isSystemEffectKind } from '../registry/effects/system-rows';
import { TRIGGER_REGISTRY } from '../registry/triggers';
import type {
    Ability,
    Condition,
    Effect,
    EffectKind,
    FlagKey,
    Limits,
    Trigger,
} from '../schema';
import type { SystemEffect } from '../schema/system-effects';

import type { Locale } from '@/lib/i18n/config';
import type { Translator } from '@/lib/i18n/translate/translator';
import { FLAG_REGISTRY } from '@/lib/utils/abilities/registry/effects/flags/flags';
import { hasStrikeBack } from '@/lib/utils/abilities/schema/effects/nested-effects';
import { CONDITION_KEYS } from '@/lib/utils/abilities/schema/kinds';
import { CONDITION_5E_KEYS } from '@/systems/d20/rules/conditions/keys';

const duration = { rounds: 2 };

const BASE_EFFECTS: Record<
    Exclude<
        EffectKind,
        | 'help'
        | 'push'
        | SystemEffect['kind']
        | 'check'
        | 'extraTurn'
        | 'strikeBack'
        | 'freeStrike'
        | 'changeScale'
        | 'changeMana'
    >,
    Effect
> = {
    modifyStat: { kind: 'modifyStat', stat: 'armor', flat: 2 },
    damageBonus: {
        kind: 'damageBonus',
        filter: { kind: 'melee' },
        percent: 10,
    },
    flag: { kind: 'flag', flag: 'guaranteedHit' },
    note: { kind: 'note', text: 'Просто нотатка' },
    dealDamage: { kind: 'dealDamage', amount: '2d6', damageType: 'fire' },
    heal: { kind: 'heal', amount: 5 },
    tempHp: { kind: 'tempHp', amount: 8 },
    dot: { kind: 'dot', damagePerRound: 3, damageType: 'poison', duration },
    hot: { kind: 'hot', healPerRound: 4, duration },
    berserk: { kind: 'berserk', damageBonusPercent: 25, duration },
    charm: { kind: 'charm', duration },
    applyCondition: { kind: 'applyCondition', condition: 'stunned', duration },
    grantAction: { kind: 'grantAction', extraActions: 1 },
    restoreSpellSlotLevels: {
        kind: 'restoreSpellSlotLevels',
        budget: 3,
        maxSlotLevel: 5,
    },
    restoreSpellSlot: { kind: 'restoreSpellSlot', count: 1 },
    drainSpellSlot: { kind: 'drainSpellSlot', count: 2 },
    mark: { kind: 'mark', markId: 'prey', duration },
    copySpellBuffs: { kind: 'copySpellBuffs' },
    repeatSave: { kind: 'repeatSave', target: 'self', match: 'grant' },
    endEffect: { kind: 'endEffect', target: 'self', match: { markId: 'prey' } },
    guard: { kind: 'guard', percent: 50, duration },
    summon: { kind: 'summon', group: 'Haven', tier: 2, count: 2 },
    raiseDead: { kind: 'raiseDead', hpPercent: 30 },
    cleanse: { kind: 'cleanse' },
    maneuver: { kind: 'maneuver', maneuver: 'dive', percentOfAttack: 150 },
    maxHpBoost: { kind: 'maxHpBoost', amount: 5 },
    randomOf: {
        kind: 'randomOf',
        options: [
            { kind: 'heal', amount: 3 },
            { kind: 'dealDamage', amount: 4 },
        ],
    },
    removeMark: { kind: 'removeMark', markId: 'prey' },
    when: {
        kind: 'when',
        if: { type: 'hpAtMost', who: 'eventTarget', amount: 20 },
        then: [{ kind: 'heal', amount: 3 }],
    },
    forcedAction: { kind: 'forcedAction', action: 'flee' },
    stabilize: { kind: 'stabilize', target: 'eventTarget' },
    breakConcentration: {
        kind: 'breakConcentration',
        save: { ability: 'constitution' },
    },
    movementMode: { kind: 'movementMode', mode: 'fly', feet: 30 },
    emitLight: { kind: 'emitLight', bright: 20, dim: 20 },
    leaveMap: { kind: 'leaveMap', mode: 'banish', duration },
};

const FLAG_OVERRIDES: Partial<Record<FlagKey, Record<string, unknown>>> = {
    castSpellOnHit: { spellIds: ['s1', 's2'] },
    spellAbsorb: { school: 'fire' },
};

const FLAG_FIXTURES: Effect[] = (Object.keys(FLAG_REGISTRY) as FlagKey[])
    .filter((flag) => flag !== 'damageThreshold')
    .map(
        (flag) =>
            ({
                kind: 'flag',
                flag,
                ...FLAG_REGISTRY[flag].defaults,
                ...FLAG_OVERRIDES[flag],
            }) as Effect
    );

const VARIANT_EFFECTS: Effect[] = [
    { kind: 'modifyStat', stat: 'attackBonus', flat: { formula: 'level/2' } },
    {
        kind: 'modifyStat',
        stat: 'maxHp',
        flat: { scale: 'bonus' },
        percent: 10,
    },
    { kind: 'modifyStat', stat: 'strength', atLeast: 19 },
    { kind: 'modifyStat', stat: 'spellSlots', flat: 1, spellLevels: [1, 2] },
    { kind: 'modifyStat', stat: 'speed', flat: -10, percent: { formula: 'x' } },
    ...(['ranged', 'magic', 'physical', 'all'] as const).map(
        (kind) =>
            ({
                kind: 'damageBonus',
                filter: { kind, school: kind === 'magic' ? 'fire' : undefined },
                flat: 3,
            }) as Effect
    ),
    {
        kind: 'damageBonus',
        filter: { kind: 'melee' },
        flat: 2,
        perMark: 'prey',
    },
    {
        kind: 'flag',
        flag: 'advantage',
        attackKind: 'melee',
        attackAbility: 'strength',
        consumeOn: 'ownAttack',
    },
    { kind: 'flag', flag: 'advantage', attackKind: 'ranged' },
    { kind: 'flag', flag: 'resistance', damageType: 'fire', percent: 100 },
    {
        kind: 'flag',
        flag: 'resistance',
        damageType: 'physical',
        percent: -50,
        attackKind: 'ranged',
        school: 'fire',
    },
    {
        kind: 'flag',
        flag: 'resistance',
        damageType: 'physical',
        percent: 25,
        attackKind: 'melee',
    },
    { kind: 'flag', flag: 'spellImmunity', spellIds: ['s1'] },
    { kind: 'flag', flag: 'spellTargeting', mode: 'all', school: 'fire' },
    {
        kind: 'flag',
        flag: 'spellTargeting',
        mode: 'area',
        spellIds: ['s1'],
        maxTargets: 4,
    },
    {
        kind: 'flag',
        flag: 'counterAttack',
        attackKinds: ['melee', 'ranged'],
        bonusPercent: 20,
    },
    {
        kind: 'flag',
        flag: 'thorns',
        damage: 5,
        damageType: 'cold',
        attackKinds: ['melee'],
        whileTempHp: true,
    },
    { kind: 'flag', flag: 'extraSummons', count: 2, spellIds: ['s1'] },
    {
        kind: 'flag',
        flag: 'saveAdvantage',
        abilities: ['wisdom', 'charisma'],
        vsSpells: true,
    },
    { kind: 'flag', flag: 'saveDisadvantage', abilities: ['strength'] },
    { kind: 'flag', flag: 'checkAdvantage', skills: ['stealth', 'perception'] },
    {
        kind: 'flag',
        flag: 'proficiency',
        kinds: ['light', 'shield', 'martial'],
    },
    {
        kind: 'flag',
        flag: 'conditionImmunity',
        conditions: ['fear', 'berserk', 'charm', 'stunned'],
    },
    { kind: 'flag', flag: 'sense', sense: 'darkvision', range: 60 },
    { kind: 'flag', flag: 'sense', sense: 'seeInvisible', range: 30 },
    { kind: 'flag', flag: 'revealed' },
    { kind: 'note', text: 'Підкинь кубик DM' },
    { kind: 'dealDamage', amount: { scale: 'dmg' } },
    {
        kind: 'dealDamage',
        amount: { formula: 'level*2' },
        falloff: [100, 50, 25],
    },
    { kind: 'dealDamage', amount: { spellRoll: 100 } },
    { kind: 'dealDamage', amount: { spellRoll: 50 } },
    { kind: 'dealDamage', amount: { spellRoll: { formula: 'x' } } },
    { kind: 'dealDamage', amount: { percentOf: 'eventDamage', value: 50 } },
    { kind: 'dealDamage', amount: { percentOf: 'maxHp', value: 10 } },
    { kind: 'dealDamage', amount: { percentOf: 'ownerAttack', value: 75 } },
    { kind: 'heal', amount: '1d8', revive: true },
    ...(
        [
            'blinded',
            'exhaustion',
            'skip_action',
            'no_bonus_action',
            'immobilized',
        ] as const
    ).map(
        (condition) =>
            ({
                kind: 'applyCondition',
                condition,
                duration,
                levels: condition === 'exhaustion' ? 2 : undefined,
                percent: condition === 'skip_action' ? 40 : undefined,
            }) as Effect
    ),
    {
        kind: 'applyCondition',
        condition: 'charmed',
        duration,
        breakOnDamage: true,
        saveEnds: { ability: 'wisdom' },
    },
    {
        kind: 'grantAction',
        extraActions: 2,
        refreshAction: true,
        refreshBonusAction: true,
        refreshReaction: true,
    },
    {
        kind: 'restoreSpellSlotLevels',
        budget: { formula: 'level' },
        maxSlotLevel: 3,
    },
    { kind: 'summon', unitId: 'unit-1' },
    { kind: 'summon', unitId: 'unit-1', count: 3 },
    { kind: 'summon', group: 'Inferno', tier: 5 },
    { kind: 'cleanse', includeConditions: true },
    { kind: 'maneuver', maneuver: 'squall', percentOfAttack: 80 },
    { kind: 'maneuver', maneuver: 'fireBurst', percentOfAttack: 120 },
];

const TRAIT_FIXTURES = [
    { kind: 'wfrpArmour', head: 1, body: 2, arm: 3, leg: 4 },
    { kind: 'wfrpWard', value: 9 },
    { kind: 'wfrpWard', value: 7, vs: { fire: true } },
    { kind: 'wfrpSize', size: 'large' },
    { kind: 'wfrpPsychology', psychology: 'terror', value: 2 },
    { kind: 'wfrpPassion', passion: 'hatred', group: 'Goblins' },
    {
        kind: 'wfrpAttack',
        attack: 'breath',
        damage: 5,
        rangeFt: 36,
        magical: true,
        breath: 'fire',
    },
    { kind: 'wfrpTalent', talent: 'dualWielder' },
    { kind: 'wfrpCreature', trait: 'swarm', rating: 2 },
    { kind: 'wfrpRegenerate' },
    { kind: 'rollModifier', roll: 'damage', mode: 'floor', min: 3 },
    { kind: 'wfrpTestMod', test: 'lore:law', sl: 1, advantage: 'advantage' },
    { kind: 'wfrpCastMod', direction: 'incoming', sl: -2, target: 'allAllies' },
    {
        kind: 'wfrpCastMod',
        direction: 'incoming',
        sl: -2,
        rangeFt: { cast: 'fb*3' },
    },
    { kind: 'wfrpFortune', pool: 'fortune', gain: 1, perSl: 2, rounds: 3 },
    {
        kind: 'wfrpCleanse',
        conditions: ['fatigued', 'stunned'],
        levels: 1,
        perSl: 2,
        affects: 'targets',
    },
    { kind: 'wfrpCrit', op: 'heal', count: 1, perSl: 2 },
    { kind: 'wfrpCorruption', delta: -1, perSl: 2 },
    { kind: 'wfrpAilment', ailment: 'disease', op: 'cure', when: 'wounded' },
    { kind: 'wfrpSlay', ifZeroWounds: true, noRaise: true },
    { kind: 'wfrpBackfire', damage: '1d10', plusSl: true },
    { kind: 'wfrpCastVariant', bonus: 4, ignore: 'metalAp', noDamage: true },
    { kind: 'wfrpMartyr' },
    { kind: 'wfrpInvisible' },
    { kind: 'wfrpAttackGate', test: 'cool', difficulty: 'average' },
    { kind: 'wfrpArmourWear', amount: 1, material: 'soft', location: 'random' },
    {
        kind: 'wfrpOnCritTaken',
        test: 'endurance',
        difficulty: 'average',
        onFail: [{ condition: 'prone' }],
    },
    { kind: 'wfrpNoFortune' },
    { kind: 'wfrpSuffocate' },
    { kind: 'wfrpChannelGain', perWounds: 2 },
    { kind: 'wfrpDenyAdvantage', attackerTags: ['undead'] },
    {
        kind: 'wfrpPassion',
        passion: 'hatred',
        group: 'Goblins',
        slAfterKill: 2,
    },
    { kind: 'wfrpPassion', passion: 'frenzy', fury: true },
    {
        kind: 'wfrpWeaponQuality',
        appliesTo: 'melee',
        onHit: { remove: ['bleeding'], block: ['bleeding'] },
    },
    { kind: 'wfrpIgnoreConditionMods', scope: 'mental' },
    { kind: 'wfrpAdvantageDrain', rangeFt: { cast: 'wpb*3' } },
    { kind: 'wfrpReroll', on: 'failedTest', mode: 'reroll' },
    { kind: 'wfrpSpellList', spellLists: ['School of Embers'] },
    {
        kind: 'wfrpDowntimeMod',
        endeavour: 'earn',
        coins: 2,
        altSkills: ['bribery'],
    },
    {
        kind: 'wfrpConditionGuard',
        condition: 'stunned',
        reduce: 1,
        per: 'encounter',
    },
    { kind: 'wfrpDowntimeMod', endeavour: 'any', healWounds: 2 },
    { kind: 'wfrpFearless', group: '=Beasts' },
    { kind: 'wfrpSpellPick', spellLists: ['Cantrips'], count: 3, xp: 'petty' },
    { kind: 'wfrpSessionPower', power: 'autoPass', test: 'endurance' },
    { kind: 'wfrpFortuneMax', add: 1 },
    { kind: 'wfrpAdvanceMod', skill: 'language', flatCost: 50 },
    {
        kind: 'wfrpTestMod',
        test: 'language',
        advantage: 'advantage',
        exceptSpec: ['magick'],
    },
    {
        kind: 'wfrpAttackModFloor',
        attack: 'ranged',
        keys: ['range.long'],
        floor: 0,
    },
    {
        kind: 'wfrpWeaponFlaw',
        flaw: 'dangerous',
        ignore: true,
        groups: ['blackpowder'],
    },
    { kind: 'wfrpDamageBonus', attack: 'melee', value: 1, when: 'advantage' },
    {
        kind: 'wfrpWeaponQuality',
        appliesTo: 'melee',
        qualities: [{ key: 'damaging' }],
        damage: 'wpb',
        ignoreAp: true,
    },
    { kind: 'd20Grapple', target: 'eventTarget' },
] as const satisfies readonly SystemEffect[];

const MERGED_EFFECTS: Effect[] = [
    { kind: 'help', target: 'eventTarget' },
    { kind: 'push', feet: 10, from: 'caster', target: 'eventTarget' },
    { kind: 'movementMode', mode: 'fly', feet: 60 },
    { kind: 'leaveMap', mode: 'banish', duration: { rounds: 2 } },
    {
        kind: 'leaveMap',
        mode: 'engulfed',
        duration: { rounds: 3 },
        escape: { ability: 'strength', dc: 14 },
        dot: { amount: '2d6', damageType: 'acid' },
    },
    { kind: 'flag', flag: 'damageThreshold', value: 10 },
    {
        kind: 'dot',
        damagePerRound: '1d6',
        damageType: 'fire',
        duration,
        linkedToCondition: true,
    },
    { kind: 'applyCondition', condition: 'grappled', duration, escapeDc: true },
    {
        kind: 'applyCondition',
        condition: 'poisoned',
        duration,
        cureSave: 'constitution',
    },
    {
        kind: 'dot',
        damagePerRound: '5d10',
        damageType: 'psychic',
        duration,
        linkedToCondition: 'frightened',
        tick: 'failedSave',
    },
    {
        kind: 'flag',
        flag: 'saveAdvantage',
        abilities: 'all',
        vsConditions: ['poisoned'],
    },
    { kind: 'applyCondition', condition: 'no_hostile_spells', duration },
    { kind: 'applyCondition', condition: 'no_damage_dealt', duration },
    { kind: 'applyCondition', condition: 'custom:marked', duration },
    {
        kind: 'damageBonus',
        filter: { kind: 'magic' },
        flat: { spellRoll: 100 },
    },
    {
        kind: 'damageBonus',
        filter: { kind: 'magic' },
        flat: { spellRoll: -100 },
    },
    { kind: 'damageBonus', filter: { kind: 'magic' }, flat: { spellRoll: 50 } },
];

export const EFFECT_FIXTURES: Effect[] = [
    ...Object.values(BASE_EFFECTS),
    ...FLAG_FIXTURES,
    ...VARIANT_EFFECTS,
    ...MERGED_EFFECTS,
    ...(TRAIT_FIXTURES as unknown as Effect[]),
    ...([
        {
            kind: 'check',
            dice: '1d20',
            bonus: 2,
            atLeast: 15,
            success: [{ kind: 'extraTurn' }],
            failure: [{ kind: 'heal', amount: 1 }],
        },
        { kind: 'extraTurn' },
        { kind: 'strikeBack', usesReaction: true },
        { kind: 'freeStrike', usesReaction: true },
        { kind: 'changeScale', scale: 'fatigue', op: 'add', amount: 1 },
        { kind: 'changeMana', op: 'add', amount: 3 },
    ] as unknown as Effect[]),
];

const isStatic = (e: Effect) => EFFECT_REGISTRY[e.kind].static;

const effectAbility = (e: Effect, i: number): Ability => ({
    id: `effect-${i}-${e.kind}${e.kind === 'flag' ? `-${e.flag}` : ''}`,
    name: `Ефект ${i}`,
    trigger:
        isStatic(e) || e.kind === 'restoreSpellSlotLevels' || e.kind === 'note'
            ? { event: 'passive' }
            : e.kind === 'forcedAction'
              ? { event: 'turnStart' }
              : (e.kind as string) === 'freeStrike'
                ? { event: 'opportunity', on: 'leaveReach' }
                : hasStrikeBack([e])
                ? { event: 'hit', role: 'target' }
                : { event: 'action' },
    effects: [e],
});

const TRIGGER_BASES: Record<Trigger['event'], Trigger> = {
    passive: { event: 'passive' },
    battleStart: { event: 'battleStart' },
    roundStart: { event: 'roundStart' },
    roundEnd: { event: 'roundEnd' },
    turnStart: { event: 'turnStart' },
    turnEnd: { event: 'turnEnd' },
    attack: { event: 'attack', phase: 'before', role: 'attacker' },
    hit: { event: 'hit', role: 'attacker' },
    kill: { event: 'kill', role: 'killer' },
    lethalDamage: { event: 'lethalDamage' },
    checkResolved: {
        event: 'checkResolved',
        scale: 'courage',
        result: 'any',
        whose: 'self',
    },
    effectExpired: { event: 'effectExpired' },
    miss: { event: 'miss', role: 'attacker' },
    damageTaken: { event: 'damageTaken', role: 'target' },
    healed: { event: 'healed', role: 'target' },
    saveResolved: { event: 'saveResolved', result: 'fail', role: 'saver' },
    moved: { event: 'moved', cause: 'any' },
    spellCast: { event: 'spellCast', phase: 'after', role: 'caster' },
    bonusAction: { event: 'bonusAction' },
    rest: { event: 'rest', kind: 'any' },
    action: { event: 'action' },
    reaction: { event: 'reaction', on: 'hitAgainst' },
    opportunity: { event: 'opportunity', on: 'any' },
};

const TRIGGER_VARIANTS: Trigger[] = [
    { event: 'attack', phase: 'after', role: 'target', attackKind: 'ranged' },
    { event: 'hit', role: 'target', whose: 'ally', attackKind: 'melee' },
    { event: 'hit', role: 'attacker', whose: 'self' },
    { event: 'kill', role: 'killerSide' },
    { event: 'kill', role: 'victimSide' },
    {
        event: 'spellCast',
        phase: 'before',
        role: 'target',
        whose: 'ally',
        spellIds: ['s1', 's2', 's3'],
        school: 'fire',
        spellLevels: [1, 3],
    },
    { event: 'spellCast', phase: 'after', role: 'target', whose: 'self' },
    { event: 'hit', role: 'attacker', source: 'spell' },
    {
        event: 'damageTaken',
        role: 'source',
        damageKinds: ['fire', 'cold'],
        minAmount: 5,
    },
];

const NOTE: Effect = { kind: 'note', text: 'x' };

const triggerAbility = (trigger: Trigger, i: number): Ability => ({
    id: `trigger-${i}-${trigger.event}`,
    name: `Тригер ${i}`,
    trigger,
    effects: [trigger.event === 'rest' ? { kind: 'tempHp', amount: 5 } : NOTE],
});

const CONDITION_BASES: Record<Condition['type'], Condition> = {
    hpBelow: { type: 'hpBelow', who: 'self', percent: 50 },
    hpAbove: { type: 'hpAbove', who: 'eventTarget', percent: 80 },
    hpAtMost: { type: 'hpAtMost', who: 'eventTarget', amount: 20 },
    attackKind: { type: 'attackKind', kind: 'magic' },
    targetHasCondition: {
        type: 'targetHasCondition',
        condition: 'grappled',
        bySelf: true,
    },
    targetCreatureType: {
        type: 'targetCreatureType',
        types: ['undead', 'fiend'],
        who: 'eventActor',
    },
    targetRace: { type: 'targetRace', races: ['Orc'] },
    weaponTrait: { type: 'weaponTrait', traits: ['finesse', 'light'] },
    targetSize: { type: 'targetSize', who: 'eventTarget', max: 'medium' },
    targetHasTag: {
        type: 'targetHasTag',
        who: 'eventTarget',
        tags: ['undead'],
    },
    saveResult: { type: 'saveResult', result: 'fail', byAtLeast: 5 },
    onTerrain: { type: 'onTerrain', who: 'eventTarget', kind: 'difficult' },
    inLight: { type: 'inLight', who: 'eventTarget', level: 'darkness' },
    targetDead: { type: 'targetDead' },
    actorIsEnemy: { type: 'actorIsEnemy' },
    actorIsGrantSource: { type: 'actorIsGrantSource' },
    hasMark: { type: 'hasMark', who: 'anyEnemy', markId: 'prey', bySelf: true },
    armorWorn: {
        type: 'armorWorn',
        categories: ['none', 'light'],
        shield: 'without',
    },
    attackRollMode: { type: 'attackRollMode', mode: 'advantage' },
    allyAdjacent: { type: 'allyAdjacent' },
    notMoved: { type: 'notMoved' },
    withThisItem: { type: 'withThisItem' },
    critical: { type: 'critical' },
    scaleAtLeast: {
        type: 'scaleAtLeast',
        who: 'self',
        scale: 'fatigue',
        value: 3,
    },
    freeTurn: { type: 'freeTurn' },
    not: { type: 'not', condition: { type: 'targetDead' } },
    all: {
        type: 'all',
        conditions: [{ type: 'targetDead' }, { type: 'notMoved' }],
    },
    any: {
        type: 'any',
        conditions: [{ type: 'targetDead' }, { type: 'allyAdjacent' }],
    },
};

const CONDITION_VARIANTS: Condition[] = [
    { type: 'hasMark', who: 'self', markId: 'prey' },
    { type: 'armorWorn', categories: ['medium', 'heavy'], shield: 'with' },
    { type: 'attackKind', kind: 'melee' },
    { type: 'hpBelow', who: 'anyAlly', percent: 25 },
];

const conditionAbility = (condition: Condition, i: number): Ability => ({
    id: `condition-${i}-${condition.type}`,
    name: `Умова ${i}`,
    trigger: { event: 'action' },
    condition,
    effects: [NOTE],
});

const PLURAL_BOUNDARIES = [1, 2, 5, 11, 21] as const;

const LIMIT_FIXTURES: Limits[] = [
    ...PLURAL_BOUNDARIES.map((n): Limits => ({ perBattle: n })),
    ...PLURAL_BOUNDARIES.map(
        (n): Limits => ({
            perRest: { rest: n % 2 ? 'short' : 'long', uses: n },
        })
    ),
    { perRest: { rest: 'long', uses: { formula: 'level/2' } } },
    { perRest: { rest: 'short', uses: { scale: 'rage' }, shortRegain: 1 } },
    { perRound: 2, perTurn: 1 },
    { perRound: 1 },
    { cooldownRounds: 3, chance: 50 },
    { pool: { key: 'ki', cost: 2 } },
    {
        perBattle: 2,
        perRest: { rest: 'long', uses: 3 },
        perRound: 1,
        perTurn: 1,
        cooldownRounds: 2,
        chance: 75,
        pool: { key: 'mana', cost: 5 },
    },
];

const limitsAbility = (limits: Limits, i: number): Ability => ({
    id: `limits-${i}`,
    name: `Ліміти ${i}`,
    trigger: { event: 'action' },
    limits,
    effects: [NOTE],
});

const SPECIAL_ABILITIES: Ability[] = [
    {
        id: 'limits-lair',
        name: 'Лігво',
        trigger: { event: 'action' },
        limits: { lair: true },
        effects: [NOTE],
    },
    ...([1, 2, 3] as const).map(
        (legendaryCost): Ability => ({
            id: `limits-legendary-${legendaryCost}`,
            name: `Легендарна ${legendaryCost}`,
            trigger: { event: 'action' },
            limits: { legendaryCost },
            effects: [NOTE],
        })
    ),
    {
        id: 'combined',
        name: 'Комбіноване',
        trigger: { event: 'hit', role: 'attacker', whose: 'ally' },
        condition: {
            type: 'all',
            conditions: [
                { type: 'hpBelow', who: 'self', percent: 50 },
                { type: 'not', condition: { type: 'targetDead' } },
            ],
        },
        limits: { perBattle: 3, perTurn: 1 },
        effects: [
            { kind: 'dealDamage', amount: '1d6', damageType: 'fire' },
            { kind: 'mark', markId: 'prey', target: 'eventTarget', duration },
            {
                kind: 'randomOf',
                options: [{ kind: 'heal', amount: 3 }, { kind: 'cleanse' }],
            },
        ],
    },
];

export const ABILITY_FIXTURES: Ability[] = [
    ...EFFECT_FIXTURES.filter(
        (e) => !isSystemEffectKind(e.kind) || isStatic(e)
    ).map(effectAbility),
    ...[...Object.values(TRIGGER_BASES), ...TRIGGER_VARIANTS].map(
        triggerAbility
    ),
    ...[...Object.values(CONDITION_BASES), ...CONDITION_VARIANTS].map(
        conditionAbility
    ),
    ...LIMIT_FIXTURES.map(limitsAbility),
    ...SPECIAL_ABILITIES,
];

export const LIMITS_FIXTURES = LIMIT_FIXTURES;

export const REGISTRY_COVERAGE = {
    effectKinds: Object.keys(EFFECT_REGISTRY) as EffectKind[],
    flagKeys: Object.keys(FLAG_REGISTRY) as FlagKey[],
    triggerEvents: Object.keys(TRIGGER_REGISTRY) as Trigger['event'][],
    conditionTypes: Object.keys(CONDITION_REGISTRY) as Condition['type'][],
    conditionKeys: [...CONDITION_KEYS, ...CONDITION_5E_KEYS],
};

const realTranslator = async (locale: Locale): Promise<Translator> => {
    const { getTranslator } = await vi.importActual<
        typeof import('@/lib/i18n/translate/translator')
    >('@/lib/i18n/translate/translator');

    return getTranslator(locale, 'abilityRegistry');
};

export const ukT = () => realTranslator('uk');

export const enT = () => realTranslator('en');
