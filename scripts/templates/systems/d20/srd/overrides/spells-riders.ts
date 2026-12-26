import { HOUR, MINUTE, rounds, SPELL_DURATION, TEN_MINUTES } from './durations';
import type { SpellOverride } from './spells';
import { DIVINATION_TARGETED } from './spells-utility';

import type { Effect, NonRandomEffect } from '@/lib/utils/abilities/schema';
import type {
    ChooseOneOption,
    InlineCast,
    SpellEffect,
    SummonInlineEffect,
    ZoneTrigger,
} from '@/lib/utils/spells/model/schema';

const strike = (damageType: string): NonRandomEffect => ({
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType,
});

const cond = (
    condition: string,
    n: number,
    saveEnds?: 'wisdom' | 'constitution'
): Extract<NonRandomEffect, { kind: 'applyCondition' }> => ({
    kind: 'applyCondition',
    condition,
    duration: rounds(n),
    ...(saveEnds && { saveEnds: { ability: saveEnds } }),
});

const auraWards = (): NonRandomEffect[] => [
    {
        kind: 'flag',
        flag: 'resistance',
        damageType: 'necrotic',
        percent: 50,
        duration: rounds(1),
    },
    { kind: 'flag', flag: 'maxHpLock', duration: rounds(1) },
];

const forced = (
    action:
        | 'wander'
        | 'halt'
        | 'attackRandom'
        | 'normal'
        | 'approach'
        | 'drop'
        | 'flee'
        | 'prone'
): NonRandomEffect => ({ kind: 'forcedAction', action, target: 'self' });

const commandOption = (
    action: 'approach' | 'drop' | 'flee' | 'prone' | 'halt',
    label: string
): ChooseOneOption => ({
    kind: 'grantAbility',
    target: 'targets',
    duration: rounds(1),
    ability: {
        id: `command-${action}`,
        name: `Command: ${label}`,
        trigger: { event: 'turnStart' },
        effects: [forced(action)],
    },
});

const eyebiteAsleep = () => ({
    ...cond('unconscious', SPELL_DURATION),
    breakOnDamage: true,
    endsOn: ['allyHelp' as const],
});

const eyebitePanicked = () => ({
    ...cond('frightened', SPELL_DURATION),
    endsOn: ['outOfSight' as const],
    endsMinFeet: 60,
});

const eyebiteStates = (): [string, NonRandomEffect][] => [
    ['Asleep', eyebiteAsleep()],
    ['Panicked', eyebitePanicked()],
    ['Sickened', cond('poisoned', SPELL_DURATION)],
];

const eyebiteRetargets = (): SpellEffect[] =>
    eyebiteStates().map(([label, effect]) => ({
        kind: 'grantCast',
        label: `Eyebite: ${label}`,
        cost: 'action',
        duration: rounds(SPELL_DURATION),
        cast: {
            targeting: { kind: 'enemy', range: 60 },
            resolution: {
                kind: 'save',
                ability: 'wisdom',
                onSuccess: 'none',
                immunityAfterSave: { rounds: SPELL_DURATION },
            },
            dice: 0,
            effects: [effect],
        },
    }));

const divineTier = (
    atMost: number,
    notAtMost: number,
    then: NonRandomEffect[]
): SpellEffect => ({
    kind: 'when',
    if: {
        type: 'all',
        conditions: [
            { type: 'hpAtMost', who: 'eventTarget', amount: atMost },
            {
                type: 'not',
                condition: {
                    type: 'hpAtMost',
                    who: 'eventTarget',
                    amount: notAtMost,
                },
            },
        ],
    },
    then,
});

const flat = (): SpellOverride => ({
    dice: 0,
    dieSides: undefined,
    upcastDice: undefined,
});

const selfCast: SpellOverride = {
    ...flat(),
    targeting: { kind: 'self' },
    resolution: { kind: 'auto' },
};

const repeat = (
    label: string,
    cost: 'action' | 'bonusAction',
    cast: InlineCast
): SpellEffect => ({
    kind: 'grantCast',
    label,
    cost,
    duration: rounds(SPELL_DURATION),
    cast,
});

const strikeZone = (ability: 'dexterity'): ZoneTrigger => ({
    save: { ability },
    effects: [strike('slashing')],
});

const searing = (
    result: 'fail' | 'success',
    amount: string | { formula: string }
): Extract<Effect, { kind: 'when' }> => ({
    kind: 'when',
    if: {
        type: 'all',
        conditions: [{ type: 'actorIsEnemy' }, { type: 'saveResult', result }],
    },
    then: [{ kind: 'dealDamage', amount, damageType: 'radiant' }],
});

// foes: Dex save, 6d12 radiant (exact half on a success); allies heal 4d12 + spellcasting modifier (the save roll is incidental); +1d12 per level above 7
const celestialZone: ZoneTrigger = {
    save: { ability: 'dexterity' },
    saveHalf: true,
    upcastDice: 1,
    effects: [
        searing('fail', '6d12'),
        searing('success', { formula: 'floor(6d12/2)' }),
        {
            kind: 'when',
            if: { type: 'not', condition: { type: 'actorIsEnemy' } },
            then: [{ kind: 'heal', amount: { formula: '4d12 + spell_mod' } }],
        },
    ],
};

const abilityCheckCurse = (): NonRandomEffect => ({
    kind: 'flag',
    flag: 'checkDisadvantage',
    skills: 'all',
    duration: rounds(SPELL_DURATION),
});

export const SPELL_RIDER_OVERRIDES: Record<string, SpellOverride> = {
    'srd-2024_ray-of-frost': {
        spellEffects: [
            strike('cold'),
            {
                kind: 'modifyStat',
                stat: 'speed',
                flat: -10,
                duration: rounds(1),
            },
        ],
    },
    'srd-2024_searing-smite': {
        ...selfCast,
        spellEffects: [
            {
                kind: 'hitRider',
                attackKind: 'melee',
                extraDice: '1d6',
                upcastDice: 1,
                damageType: 'fire',
                charges: 1,
                duration: rounds(SPELL_DURATION),
                onHit: [
                    cond('custom:searing', MINUTE, 'constitution'),
                    {
                        kind: 'dot',
                        damagePerRound: '1d6',
                        damageType: 'fire',
                        duration: rounds(MINUTE),
                        linkedToCondition: true,
                    },
                ],
            },
        ],
    },
    'srd-2024_ensnaring-strike': {
        ...selfCast,
        spellEffects: [
            {
                kind: 'hitRider',
                attackKind: 'melee',
                extraDice: '0d6',
                damageType: 'piercing',
                charges: 1,
                duration: rounds(SPELL_DURATION),
                upcastDice: 1,
                save: {
                    ability: 'strength',
                    saveModeIf: [
                        {
                            if: {
                                type: 'targetSize',
                                who: 'eventTarget',
                                min: 'large',
                            },
                            mode: 'advantage',
                        },
                    ],
                    onFail: [
                        {
                            kind: 'applyCondition',
                            condition: 'restrained',
                            duration: rounds(SPELL_DURATION),
                            escapeDc: true,
                        },
                        {
                            kind: 'dot',
                            damagePerRound: '1d6',
                            damageType: 'piercing',
                            duration: rounds(SPELL_DURATION),
                            linkedToCondition: true,
                        },
                    ],
                },
            },
        ],
    },
    'srd-2024_sunburst': {
        spellEffects: [
            strike('radiant'),
            cond('blinded', MINUTE, 'constitution'),
        ],
    },
    'srd-2024_sunbeam': {
        spellEffects: [
            strike('radiant'),
            cond('blinded', 1),
            repeat('Sunbeam', 'action', {
                targeting: {
                    kind: 'template',
                    shape: 'line',
                    size: 60,
                    side: 'enemy',
                    maxTargets: 20,
                },
                resolution: {
                    kind: 'save',
                    ability: 'constitution',
                    onSuccess: 'half',
                },
                dice: 6,
                dieSides: 8,
                effects: [strike('radiant'), cond('blinded', 1)],
            }),
        ],
    },
    'srd-2024_weird': {
        spellEffects: [
            strike('psychic'),
            cond('frightened', SPELL_DURATION, 'wisdom'),
            {
                kind: 'dot',
                damagePerRound: '5d10',
                damageType: 'psychic',
                duration: rounds(SPELL_DURATION),
                linkedToCondition: 'frightened',
                tick: 'failedSave',
            },
        ],
    },
    'srd-2024_phantasmal-killer': {
        spellEffects: [
            strike('psychic'),
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: rounds(SPELL_DURATION),
                saveEnds: { ability: 'wisdom' },
                modifiers: [
                    { kind: 'flag', flag: 'disadvantage' },
                    { kind: 'flag', flag: 'checkDisadvantage', skills: 'all' },
                ],
                ability: {
                    id: 'phantasmal-killer-fear',
                    name: 'Phantasmal Killer',
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'note',
                            text: 'Disadvantage on ability checks and attack rolls; a failed save at turn end deals the damage again.',
                        },
                    ],
                },
            },
            {
                kind: 'dot',
                damagePerRound: { spellRoll: 100 },
                damageType: 'psychic',
                duration: rounds(SPELL_DURATION),
                linkedToCondition: true,
                tick: 'failedSave',
            },
        ],
    },
    'srd-2024_fear': {
        spellEffects: [
            {
                ...cond('frightened', SPELL_DURATION),
                saveEnds: { ability: 'wisdom', when: 'noSightOfSource' },
            },
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: rounds(SPELL_DURATION),
                linkedToCondition: 'frightened',
                ability: {
                    id: 'fear-flee',
                    name: 'Fear: flee',
                    trigger: { event: 'turnStart' },
                    effects: [forced('flee')],
                },
            },
        ],
    },
    'srd-2024_mind-spike': {
        spellEffects: [
            strike('psychic'),
            {
                kind: 'flag',
                flag: 'revealed',
                to: 'grantSource',
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_shield': {
        casting: {
            text: 'reaction',
            trigger:
                'which you take when you are hit by an attack roll or targeted by the Magic Missile spell',
            reactionOn: { on: 'hitAgainst' },
        },
        spellEffects: [
            { kind: 'modifyStat', stat: 'armor', flat: 5, duration: rounds(1) },
            {
                kind: 'flag',
                flag: 'spellImmunity',
                spellIds: ['srd-2024_magic-missile'],
                duration: rounds(1),
            },
        ],
    },
    'srd-2024_warding-bond': {
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat: 1,
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'modifyStat',
                stat: 'savingThrow',
                flat: 1,
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'flag',
                flag: 'resistance',
                damageType: 'all',
                percent: 50,
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: rounds(SPELL_DURATION),
                ability: {
                    id: 'warding-bond-link',
                    name: 'Warding Bond',
                    trigger: { event: 'damageTaken', role: 'target' },
                    effects: [
                        {
                            kind: 'dealDamage',
                            target: 'grantSource',
                            amount: { percentOf: 'eventDamage', value: 100 },
                        },
                    ],
                },
            },
        ],
    },
    'srd-2024_mind-blank': {
        spellEffects: [
            {
                kind: 'flag',
                flag: 'conditionImmunity',
                conditions: ['charmed', 'charm'],
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'flag',
                flag: 'resistance',
                damageType: 'psychic',
                percent: 100,
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'flag',
                flag: 'spellImmunity',
                spellIds: DIVINATION_TARGETED,
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_sleep': {
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'incapacitated',
                duration: rounds(10),
                saveEnds: {
                    ability: 'wisdom',
                    tally: {
                        successes: 1,
                        failures: 1,
                        onFail: [{ condition: 'unconscious', rounds: 10 }],
                    },
                },
            },
        ],
    },
    'srd-2024_blight': {
        resolution: {
            kind: 'save',
            ability: 'constitution',
            onSuccess: 'half',
            saveModeIf: [
                {
                    if: { type: 'targetCreatureType', types: ['plant'] },
                    mode: 'autoFail',
                },
            ],
        },
    },
    'srd-2024_slow': {
        spellEffects: [
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: rounds(SPELL_DURATION),
                saveEnds: { ability: 'wisdom' },
                markers: ['no_reaction', 'action_or_bonus', 'one_attack'],
                modifiers: [
                    { kind: 'modifyStat', stat: 'speed', percent: -50 },
                    { kind: 'modifyStat', stat: 'armor', flat: -2 },
                    {
                        kind: 'modifyStat',
                        stat: 'savingThrow',
                        saveAbility: 'dexterity',
                        flat: -2,
                    },
                    {
                        kind: 'flag',
                        flag: 'spellFailure',
                        percent: 25,
                        somaticOnly: true,
                    },
                ],
                ability: {
                    id: 'slow-effect',
                    name: 'Slow',
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'note',
                            text: 'Slowed: one action or bonus action, one attack, no reactions.',
                        },
                    ],
                },
            },
        ],
    },
    'srd-2024_vicious-mockery': {
        spellEffects: [
            strike('psychic'),
            {
                kind: 'flag',
                flag: 'disadvantage',
                consumeOn: 'ownAttack',
                duration: rounds(1),
            },
        ],
    },
    'srd-2024_befuddlement': {
        spellEffects: [strike('psychic'), cond('disable_spell_casting', 600)],
    },
    'srd-2024_gaseous-form': {
        spellEffects: [
            {
                kind: 'movementMode',
                mode: 'fly',
                feet: 10,
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'movementMode',
                mode: 'hover',
                duration: rounds(SPELL_DURATION),
            },
            ...(['slashing', 'piercing', 'bludgeoning'] as const).map(
                (damageType): NonRandomEffect => ({
                    kind: 'flag',
                    flag: 'resistance',
                    damageType,
                    percent: 50,
                    duration: rounds(SPELL_DURATION),
                })
            ),
            {
                kind: 'flag',
                flag: 'conditionImmunity',
                conditions: ['prone'],
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'flag',
                flag: 'saveAdvantage',
                abilities: ['strength', 'dexterity', 'constitution'],
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'flag',
                flag: 'passesWalls',
                duration: rounds(SPELL_DURATION),
            },
            cond('disable_melee_attacks', SPELL_DURATION),
            cond('disable_ranged_attacks', SPELL_DURATION),
            cond('disable_spell_casting', SPELL_DURATION),
            {
                kind: 'mark',
                markId: 'gaseous-form',
                positive: true,
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_freedom-of-movement': {
        spellEffects: [
            {
                kind: 'flag',
                flag: 'conditionImmunity',
                conditions: ['restrained', 'grappled', 'paralyzed'],
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'flag',
                flag: 'ignoreDifficultTerrain',
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_arcane-hand': {
        spellEffects: [
            {
                kind: 'summonInline',
                name: 'Arcane Hand',
                speed: 60,
                size: 'large',
                ac: 20,
                hp: 40,
                count: 1,
                duration: rounds(SPELL_DURATION),
                attacks: [
                    {
                        name: 'Clenched Fist',
                        attackBonus: 8,
                        damageDice: '5d8',
                        damageType: 'force',
                    },
                ],
                multiattack: 1,
                scaling: {
                    hp: 'casterMaxHp',
                    attackBonus: 'spellAttack',
                    damage: 'floor(9*(slotLevel-5))',
                },
                abilities: [
                    {
                        id: 'forceful-hand',
                        name: 'Forceful Hand',
                        description:
                            'Strength save or pushed 5 feet plus five times the spellcasting modifier; modelled as a 15-foot push; the DC is your spell save DC.',
                        trigger: { event: 'bonusAction' },
                        save: { ability: 'strength', dc: 15 },
                        effects: [
                            {
                                kind: 'push',
                                feet: 15,
                                from: 'caster',
                                target: 'eventTarget',
                            },
                        ],
                    },
                    {
                        id: 'grasping-hand',
                        name: 'Grasping Hand',
                        description:
                            'Dexterity save or Grappled, the DC is your spell save DC.',
                        trigger: { event: 'bonusAction' },
                        save: { ability: 'dexterity', dc: 15 },
                        effects: [
                            {
                                kind: 'applyCondition',
                                condition: 'grappled',
                                duration: rounds(SPELL_DURATION),
                                target: 'eventTarget',
                            },
                        ],
                    },
                    {
                        id: 'crush',
                        name: 'Crush',
                        description:
                            'While the hand grapples a target: 4d6 plus the spellcasting modifier Bludgeoning; the modifier is not added.',
                        trigger: { event: 'bonusAction' },
                        effects: [
                            {
                                kind: 'dealDamage',
                                amount: '4d6',
                                damageType: 'bludgeoning',
                                target: 'eventTarget',
                            },
                        ],
                    },
                ],
            },
            {
                kind: 'note',
                text: 'Interposing Hand: the hand grants Half Cover and its space is Difficult Terrain; the hand HP is the caster maximum.',
            },
        ],
    },
    'srd-2024_bestow-curse': {
        ...flat(),
        spellEffects: [
            {
                kind: 'chooseOne',
                options: [
                    abilityCheckCurse(),
                    {
                        kind: 'flag',
                        flag: 'disadvantage',
                        duration: rounds(SPELL_DURATION),
                    },
                    {
                        kind: 'applyCondition',
                        condition: 'skip_action',
                        percent: 50,
                        duration: rounds(SPELL_DURATION),
                    },
                    {
                        kind: 'mark',
                        markId: 'bestow-curse',
                        duration: rounds(SPELL_DURATION),
                    },
                ],
            },
            {
                kind: 'damageBonus',
                filter: { kind: 'all' },
                roll: '+1d8',
                perMark: 'bestow-curse',
                target: 'self',
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_conjure-celestial': {
        dice: 4,
        dieSides: 12,
        targeting: {
            kind: 'template',
            shape: 'circle',
            size: 10,
            side: 'all',
            maxTargets: 20,
            exact: true,
            range: 90,
            zone: {
                rounds: SPELL_DURATION,
                side: 'all',
                light: 'bright',
                onEnter: celestialZone,
                onTurnEnd: celestialZone,
                move: { feet: 30, by: 'free' },
            },
        },
        resolution: { kind: 'auto' },
        spellEffects: [],
    },
    'srd-2024_geas': {
        ...flat(),
        spellEffects: [cond('charmed', SPELL_DURATION)],
    },
    'srd-2024_sequester': {
        spellEffects: [
            { ...cond('unconscious', 14400), breakOnDamage: true },
            {
                kind: 'flag',
                flag: 'spellImmunity',
                spellIds: DIVINATION_TARGETED,
                duration: rounds(14400),
                linkedToCondition: 'unconscious',
            },
            { ...cond('invisible', 14400), linkedToCondition: 'unconscious' },
        ],
    },
    'srd-2024_power-word-stun': {
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'when',
                if: { type: 'hpAtMost', who: 'eventTarget', amount: 150 },
                then: [cond('stunned', 99, 'constitution')],
                else: [
                    {
                        kind: 'modifyStat',
                        stat: 'speed',
                        percent: -100,
                        duration: rounds(1),
                    },
                ],
            },
        ],
    },
    'srd-2024_divine-word': {
        targeting: { kind: 'area', side: 'enemy', maxTargets: 20, range: 30 },
        spellEffects: [
            {
                kind: 'when',
                if: {
                    type: 'targetCreatureType',
                    types: ['celestial', 'elemental', 'fey', 'fiend'],
                },
                then: [
                    {
                        kind: 'leaveMap',
                        mode: 'banish',
                        duration: rounds(14400),
                    },
                ],
            },
            divineTier(30, 20, [
                cond('blinded', HOUR),
                cond('deafened', HOUR),
                cond('stunned', HOUR),
            ]),
            divineTier(40, 30, [
                cond('blinded', TEN_MINUTES),
                cond('deafened', TEN_MINUTES),
            ]),
            divineTier(50, 40, [cond('deafened', MINUTE)]),
            {
                kind: 'when',
                if: { type: 'hpAtMost', who: 'eventTarget', amount: 20 },
                then: [
                    {
                        kind: 'dealDamage',
                        amount: 0,
                        damageType: 'radiant',
                        killIfHpAtMost: 20,
                    },
                ],
            },
        ],
    },
    'srd-2024_command': {
        spellEffects: [
            {
                kind: 'chooseOne',
                options: [
                    commandOption('approach', 'Approach'),
                    commandOption('drop', 'Drop'),
                    commandOption('flee', 'Flee'),
                    commandOption('prone', 'Grovel'),
                    commandOption('halt', 'Halt'),
                ],
            },
        ],
    },
    'srd-2024_confusion': {
        resolution: { kind: 'save', ability: 'wisdom', onSuccess: 'none' },
        spellEffects: [
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: rounds(SPELL_DURATION),
                saveEnds: { ability: 'wisdom' },
                markers: ['no_bonus_action', 'no_reaction'],
                ability: {
                    id: 'confusion-behavior',
                    name: 'Confusion',
                    trigger: { event: 'turnStart' },
                    effects: [
                        {
                            kind: 'randomOf',
                            weights: [1, 5, 2, 2],
                            options: [
                                forced('wander'),
                                forced('halt'),
                                forced('attackRandom'),
                                forced('normal'),
                            ],
                        },
                    ],
                },
            },
        ],
    },
    'srd-2024_calm-emotions': {
        targeting: {
            kind: 'template',
            shape: 'circle',
            size: 20,
            side: 'all',
            maxTargets: 20,
            range: 60,
            exact: true,
            filter: { creatureTypes: ['humanoid'] },
        },
        spellEffects: [
            {
                kind: 'chooseOne',
                options: [
                    {
                        kind: 'suppressConditions',
                        conditions: ['charmed', 'frightened'],
                        rounds: SPELL_DURATION,
                        immune: true,
                    },
                    {
                        ...cond('indifferent', SPELL_DURATION),
                        breakOnDamage: true,
                    },
                ],
            },
        ],
    },
    'srd-2024_eyebite': {
        resolution: {
            kind: 'save',
            ability: 'wisdom',
            onSuccess: 'none',
            immunityAfterSave: { rounds: SPELL_DURATION },
        },
        spellEffects: [
            {
                kind: 'chooseOne',
                options: eyebiteStates().map(([, effect]) => effect),
            },
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: rounds(SPELL_DURATION),
                linkedToCondition: 'frightened',
                ability: {
                    id: 'eyebite-flee',
                    name: 'Eyebite: Panicked',
                    trigger: { event: 'turnStart' },
                    effects: [forced('flee')],
                },
            },
            ...eyebiteRetargets(),
        ],
    },
    'srd-2024_arcane-sword': {
        addAbilityMod: true,
        spellEffects: [
            strike('force'),
            repeat('Arcane Sword', 'bonusAction', {
                targeting: { kind: 'enemy', range: 90 },
                resolution: { kind: 'attack' },
                dice: 4,
                dieSides: 12,
                addAbilityMod: true,
                effects: [strike('force')],
            }),
        ],
    },
    'srd-2024_flame-blade': {
        ...selfCast,
        spellEffects: [
            repeat('Flame Blade', 'action', {
                targeting: { kind: 'enemy', range: 5 },
                resolution: { kind: 'attack' },
                dice: 3,
                dieSides: 6,
                upcastDice: 1,
                addAbilityMod: true,
                effects: [strike('fire')],
            }),
            {
                kind: 'emitLight',
                bright: 10,
                dim: 10,
                target: 'self',
                duration: rounds(TEN_MINUTES),
            },
        ],
    },
    'srd-2024_produce-flame': {
        ...selfCast,
        spellEffects: [
            {
                kind: 'emitLight',
                bright: 20,
                dim: 20,
                target: 'self',
                duration: rounds(TEN_MINUTES),
            },
            repeat('Produce Flame', 'action', {
                targeting: { kind: 'enemy', range: 60 },
                resolution: { kind: 'attack' },
                dice: 1,
                dieSides: 8,
                cantripScaling: true,
                effects: [strike('fire')],
            }),
        ],
    },
    'srd-2024_aura-of-life': {
        spellEffects: [
            {
                kind: 'flag',
                flag: 'resistance',
                damageType: 'necrotic',
                percent: 50,
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'flag',
                flag: 'maxHpLock',
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'anchoredZone',
                radiusFeet: 30,
                side: 'allies',
                onEnter: { effects: auraWards() },
                onTurnStart: {
                    effects: [
                        ...auraWards(),
                        {
                            kind: 'when',
                            if: {
                                type: 'targetHasCondition',
                                condition: 'unconscious',
                            },
                            then: [{ kind: 'heal', amount: 1, revive: true }],
                        },
                    ],
                },
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    // the pack is a free-moving zone (30 ft once per turn); the Str-save advantage next to it is simplified to the caster alone
    'srd-2024_conjure-animals': {
        dice: 3,
        dieSides: 10,
        targeting: {
            kind: 'template',
            shape: 'circle',
            size: 15,
            side: 'all',
            maxTargets: 20,
            exact: true,
            range: 60,
            zone: {
                rounds: SPELL_DURATION,
                side: 'enemies',
                onEnter: strikeZone('dexterity'),
                onTurnEnd: strikeZone('dexterity'),
                move: { feet: 30, by: 'free' },
            },
        },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'flag',
                flag: 'saveAdvantage',
                abilities: ['strength'],
                target: 'self',
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_conjure-elemental': {
        dice: 8,
        dieSides: 8,
        upcastDice: 1,
        targeting: {
            kind: 'template',
            shape: 'circle',
            size: 5,
            side: 'all',
            maxTargets: 1,
            exact: true,
            range: 60,
        },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'chooseOne',
                options: [
                    ['Air', 'lightning'],
                    ['Earth', 'thunder'],
                    ['Fire', 'fire'],
                    ['Water', 'cold'],
                ].map(
                    ([element, damageType]): SummonInlineEffect => ({
                        kind: 'summonInline',
                        name: `Elemental Spirit (${element})`,
                        size: 'large',
                        ac: 10,
                        hp: null,
                        count: 1,
                        aura: {
                            radiusFeet: 5,
                            side: 'enemies',
                            onEnter: elementalGrasp(damageType),
                            onTurnStart: elementalGrasp(damageType),
                        },
                        duration: rounds(SPELL_DURATION),
                    })
                ),
            },
        ],
    },
    'srd-2024_conjure-fey': {
        addAbilityMod: true,
        spellEffects: [
            strike('psychic'),
            cond('frightened', 1),
            repeat('Fey Spirit', 'bonusAction', {
                targeting: { kind: 'enemy', range: 35 },
                resolution: { kind: 'attack' },
                dice: 3,
                dieSides: 12,
                upcastDice: 1,
                addAbilityMod: true,
                effects: [strike('psychic'), cond('frightened', 1)],
            }),
        ],
    },
};

function elementalGrasp(damageType: string): ZoneTrigger {
    return {
        save: { ability: 'dexterity' },
        effects: [
            strike(damageType),
            {
                kind: 'applyCondition',
                condition: 'restrained',
                duration: rounds(SPELL_DURATION),
                saveEnds: { ability: 'dexterity' },
            },
        ],
    };
}
