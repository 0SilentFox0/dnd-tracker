import type { SpellRow } from '../lib/types';
import { HOUR, MINUTE, rounds, SPELL_DURATION, TEN_MINUTES } from './durations';
import { endsOnOwnAction, repeatSaveOnDamage } from './grants';
import { SPELL_RIDER_OVERRIDES } from './spells-riders';
import { UTILITY_SPELL_OVERRIDES } from './spells-utility';

import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type {
    ChooseOneOption,
    InlineCast,
    SpellEffect,
    SpellTargeting,
    SpellZone,
    ZoneTrigger,
} from '@/lib/utils/spells/model/schema';

export type SpellOverride = Partial<
    Omit<SpellRow, 'slug' | 'name' | 'level' | 'groupId' | 'description'>
>;

const DAMAGE_RAYS = ['fire', 'acid', 'lightning', 'poison', 'cold'];

export const FRIENDLY_FIRE_SPELLS: ReadonlySet<string> = new Set(
    [
        'acid-splash',
        'burning-hands',
        'circle-of-death',
        'cloudkill',
        'color-spray',
        'cone-of-cold',
        'confusion',
        'delayed-blast-fireball',
        'earthquake',
        'entangle',
        'faerie-fire',
        'fear',
        'fire-storm',
        'fireball',
        'flame-strike',
        'freezing-sphere',
        'gust-of-wind',
        'hypnotic-pattern',
        'ice-storm',
        'incendiary-cloud',
        'insect-plague',
        'lightning-bolt',
        'meteor-swarm',
        'moonbeam',
        'prismatic-spray',
        'shatter',
        'sleep',
        'sleet-storm',
        'stinking-cloud',
        'sunbeam',
        'sunburst',
        'thunderwave',
        'vitriolic-sphere',
        'web',
        'weird',
        'wall-of-fire',
        'storm-of-vengeance',
        'tsunami',
        'wind-wall',
    ].map((slug) => `srd-2024_${slug}`)
);

const suggestionOrders = (n: number): SpellEffect => ({
    kind: 'chooseOne',
    options: (['halt', 'flee', 'approach'] as const).map(
        (action): ChooseOneOption => ({
            kind: 'grantAbility',
            target: 'targets',
            duration: rounds(n),
            linkedToCondition: 'charmed',
            ability: {
                id: `suggestion-${action}`,
                name: `Suggestion: ${action}`,
                trigger: { event: 'turnStart' },
                effects: [{ kind: 'forcedAction', action, target: 'self' }],
            },
        })
    ),
});

const FIGHTING_ADVANTAGE_SAVE: SpellOverride['resolution'] = {
    kind: 'save',
    ability: 'wisdom',
    onSuccess: 'none',
    saveModeIf: [{ if: { type: 'actorIsEnemy' }, mode: 'advantage' }],
};

const NO_DAMAGE: SpellOverride = {
    dice: 0,
    dieSides: undefined,
    upcastDice: undefined,
    spellEffects: [],
};

const CURSE_SPELLS = ['srd-2024_bestow-curse', 'srd-2024_hex'];

const sizeShift = (
    id: 'enlarge' | 'reduce',
    roll: '+1d4' | '-1d4',
    enlarged: boolean
): ChooseOneOption => ({
    kind: 'grantAbility',
    target: 'targets',
    duration: rounds(SPELL_DURATION),
    modifiers: [
        { kind: 'damageBonus', filter: { kind: 'physical' }, roll },
        enlarged
            ? { kind: 'flag', flag: 'saveAdvantage', abilities: ['strength'] }
            : {
                  kind: 'flag',
                  flag: 'saveDisadvantage',
                  abilities: ['strength'],
              },
        enlarged
            ? { kind: 'flag', flag: 'checkAdvantage', skills: ['athletics'] }
            : {
                  kind: 'flag',
                  flag: 'checkDisadvantage',
                  skills: ['athletics'],
              },
    ],
    ability: {
        id: `${id}-size`,
        name: enlarged ? 'Enlarge' : 'Reduce',
        trigger: { event: 'passive' },
        effects: [
            {
                kind: 'note',
                text: enlarged
                    ? 'Size increases by one category.'
                    : 'Size decreases by one category.',
            },
        ],
    },
});

const dominateEffects = (): SpellEffect[] => [
    {
        kind: 'applyCondition',
        condition: 'charmed',
        duration: rounds(SPELL_DURATION),
        saveEnds: { ability: 'wisdom', when: 'trigger' },
    },
    {
        kind: 'charm',
        duration: rounds(SPELL_DURATION),
        affectsHeroes: true,
        linkedToCondition: 'charmed',
    },
    repeatSaveOnDamage(),
];

const resist = (
    damageType: string,
    percent = 50,
    n = SPELL_DURATION
): NonRandomEffect => ({
    kind: 'flag',
    flag: 'resistance',
    damageType,
    percent,
    duration: rounds(n),
});

const RESISTANCE_TYPES = [
    'acid',
    'bludgeoning',
    'cold',
    'fire',
    'lightning',
    'necrotic',
    'piercing',
    'poison',
    'radiant',
    'slashing',
    'thunder',
];

const damageChoice = (types: string[]): SpellEffect => ({
    kind: 'chooseOne',
    options: types.map(
        (damageType): NonRandomEffect => ({
            kind: 'dealDamage',
            amount: { spellRoll: 100 },
            damageType,
        })
    ),
});

const smite = (
    extraDice: string,
    damageType: string,
    upcast: { upcastDice: number; maxDice?: number },
    more: Partial<Extract<SpellEffect, { kind: 'hitRider' }>> = {}
): SpellEffect => ({
    kind: 'hitRider',
    attackKind: 'melee',
    extraDice,
    ...upcast,
    ...more,
    damageType,
    charges: 1,
    duration: rounds(1),
    expireAtTurnEnd: true,
});

const sphere = (
    radius: number,
    range: number,
    zone: SpellZone
): SpellTargeting => ({
    kind: 'template',
    shape: 'circle',
    size: radius,
    side: 'all',
    maxTargets: 20,
    exact: true,
    range,
    zone,
});

const restrain: NonRandomEffect = {
    kind: 'applyCondition',
    condition: 'restrained',
    duration: rounds(SPELL_DURATION),
    escapeDc: true,
};

const noCasting: ZoneTrigger = {
    effects: [
        {
            kind: 'applyCondition',
            condition: 'disable_spell_casting',
            duration: rounds(1),
        },
    ],
};

const areaSave = (
    ability: NonNullable<ZoneTrigger['save']>['ability'],
    damageType: string
): ZoneTrigger => ({
    save: { ability },
    saveHalf: true,
    effects: [{ kind: 'dealDamage', amount: { spellRoll: 100 }, damageType }],
});

const CHECK_SKILLS: Record<string, SkillKey[]> = {
    strength: ['athletics'],
    dexterity: ['acrobatics', 'sleightOfHand', 'stealth'],
    intelligence: ['arcana', 'history', 'investigation', 'nature', 'religion'],
    wisdom: ['animalHandling', 'insight', 'medicine', 'perception', 'survival'],
    charisma: ['deception', 'intimidation', 'performance', 'persuasion'],
};

const abilityChecks = (
    flag: 'checkAdvantage' | 'checkDisadvantage'
): SpellEffect => ({
    kind: 'chooseOne',
    options: Object.values(CHECK_SKILLS).map(
        (skills): NonRandomEffect => ({
            kind: 'flag',
            flag,
            skills,
            duration: rounds(SPELL_DURATION),
        })
    ),
});

const cube = (
    size: number,
    range: number,
    zone: SpellZone
): SpellTargeting => ({
    kind: 'template',
    shape: 'cube',
    size,
    side: 'all',
    maxTargets: 20,
    range,
    zone,
});

const wall = (
    size: number,
    range: number,
    zone: SpellZone
): SpellTargeting => ({
    kind: 'template',
    shape: 'line',
    size,
    side: 'all',
    maxTargets: 20,
    range,
    zone,
});

const saveRestrained = (ability: 'strength' | 'dexterity'): ZoneTrigger => ({
    save: { ability },
    effects: [restrain],
});

const repeatDamage = (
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

const fireShield = (
    shield: string,
    resisted: string,
    retaliation: string
): ChooseOneOption => ({
    kind: 'grantAbility',
    target: 'self',
    duration: rounds(SPELL_DURATION),
    ability: {
        id: `fire-shield-${shield}`,
        name: `Fire Shield (${shield})`,
        trigger: { event: 'passive' },
        effects: [
            {
                kind: 'flag',
                flag: 'resistance',
                damageType: resisted,
                percent: 50,
            },
            {
                kind: 'flag',
                flag: 'thorns',
                damage: 9,
                damageType: retaliation,
                attackKinds: ['melee'],
            },
        ],
    },
});

const strike = (damageType: string): NonRandomEffect => ({
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType,
});

const gp = (
    name: string,
    minGp: number,
    consumed: boolean,
    qty = 1
): NonNullable<SpellOverride['ingredients']>[number] => ({
    name,
    qty,
    minGp,
    consumed,
    focus: false,
});

const vampiricHeal: NonRandomEffect = {
    kind: 'heal',
    amount: { percentOf: 'eventDamage', value: 50 },
    target: 'self',
};

// sides/targets of popular spells and timed buffs (flat approximations of 1d4 bonuses), checked by hand against SRD 5.2
const timed = (condition: string): NonRandomEffect => ({
    kind: 'applyCondition',
    condition,
    duration: rounds(1),
});

const pronePerSave: ZoneTrigger = {
    save: { ability: 'dexterity' },
    effects: [timed('prone')],
};

const sleetStormTrigger: ZoneTrigger = {
    save: { ability: 'dexterity' },
    effects: [timed('prone'), { kind: 'breakConcentration' }],
};

const strengthGrab: ZoneTrigger = {
    save: { ability: 'strength' },
    effects: [strike('bludgeoning'), restrain],
};

const houndBite: ZoneTrigger = {
    save: { ability: 'dexterity' },
    effects: [strike('force')],
};

const BASE_SPELL_OVERRIDES: Record<string, SpellOverride> = {
    'srd-2024_hellish-rebuke': {
        casting: {
            text: 'reaction',
            trigger:
                'which you take in response to taking damage from a creature that you can see within 60 feet of yourself',
            reactionOn: { on: 'damageTaken' },
        },
    },
    'srd-2024_bless': {
        ...NO_DAMAGE,
        targeting: { kind: 'area', side: 'ally', maxTargets: 3, range: 30 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'attackBonus',
                roll: '+1d4',
                duration: rounds(10),
            },
            {
                kind: 'modifyStat',
                stat: 'savingThrow',
                roll: '+1d4',
                duration: rounds(10),
            },
        ],
        upcastTargets: 1,
    },
    'srd-2024_bane': {
        ...NO_DAMAGE,
        targeting: { kind: 'area', side: 'enemy', maxTargets: 3, range: 30 },
        resolution: { kind: 'save', ability: 'charisma', onSuccess: 'none' },
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'attackBonus',
                roll: '-1d4',
                duration: rounds(10),
            },
            {
                kind: 'modifyStat',
                stat: 'savingThrow',
                roll: '-1d4',
                duration: rounds(10),
            },
        ],
        upcastTargets: 1,
    },
    'srd-2024_shield': {
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        spellEffects: [
            { kind: 'modifyStat', stat: 'armor', flat: 5, duration: rounds(1) },
        ],
    },
    'srd-2024_shield-of-faith': {
        targeting: { kind: 'ally', range: 60 },
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat: 2,
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_mage-armor': {
        targeting: { kind: 'ally', range: 5 },
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat: 3,
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_haste': {
        targeting: { kind: 'ally', range: 30 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat: 2,
                duration: rounds(10),
            },
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: rounds(10),
                ability: {
                    id: 'haste-action',
                    name: 'Haste',
                    trigger: { event: 'turnStart' },
                    effects: [
                        {
                            kind: 'grantAction',
                            extraActions: 1,
                            only: [
                                'attack1',
                                'dash',
                                'disengage',
                                'hide',
                                'utilize',
                            ],
                            target: 'self',
                        },
                    ],
                },
            },
            {
                kind: 'modifyStat',
                stat: 'speed',
                percent: 100,
                duration: rounds(10),
            },
            {
                kind: 'flag',
                flag: 'saveAdvantage',
                abilities: ['dexterity'],
                duration: rounds(10),
            },
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: rounds(10),
                ability: {
                    id: 'lethargy',
                    name: 'Lethargy',
                    trigger: { event: 'effectExpired' },
                    effects: [
                        {
                            kind: 'applyCondition',
                            condition: 'incapacitated',
                            duration: rounds(1),
                        },
                        {
                            kind: 'modifyStat',
                            stat: 'speed',
                            percent: -100,
                            duration: rounds(1),
                        },
                    ],
                },
            },
        ],
    },
    'srd-2024_slow': {
        targeting: {
            kind: 'template',
            shape: 'cube',
            size: 40,
            side: 'enemy',
            maxTargets: 6,
            range: 120,
        },
        resolution: { kind: 'save', ability: 'wisdom', onSuccess: 'none' },
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat: -2,
                duration: rounds(10),
            },
            {
                kind: 'modifyStat',
                stat: 'savingThrow',
                flat: -2,
                duration: rounds(10),
            },
        ],
    },
    'srd-2024_faerie-fire': {
        resolution: { kind: 'save', ability: 'dexterity', onSuccess: 'none' },
        spellEffects: [
            {
                kind: 'flag',
                flag: 'advantageForAttackers',
                duration: rounds(10),
            },
            { kind: 'flag', flag: 'revealed', duration: rounds(10) },
            { kind: 'emitLight', bright: 0, dim: 10, duration: rounds(10) },
        ],
    },
    'srd-2024_starry-wisp': {
        spellEffects: [
            strike('radiant'),
            { kind: 'flag', flag: 'revealed', duration: rounds(2) },
            { kind: 'emitLight', bright: 0, dim: 10, duration: rounds(2) },
        ],
    },
    'srd-2024_magic-missile': {
        dice: 1,
        dieSides: 4,
        targeting: {
            kind: 'area',
            side: 'enemy',
            maxTargets: 3,
            range: 120,
            projectiles: true,
        },
        resolution: { kind: 'auto' },
        spellEffects: [
            strike('force'),
        ],
        upcastTargets: 1,
        fixedDice: true,
        damageBonus: 1,
    },
    'srd-2024_heal': {
        targeting: { kind: 'ally', range: 60 },
        resolution: { kind: 'auto' },
        spellEffects: [
            { kind: 'heal', amount: 70, upcastAmount: 10 },
            { kind: 'cleanse', conditions: ['blinded', 'deafened', 'poisoned'] },
        ],
    },
    // Short Rest benefits (without Hit Dice) + 2d8 HP once per Long Rest; the day-long sheet entry is the repeat guard
    'srd-2024_prayer-of-healing': {
        executionMode: 'utility',
        dice: 0,
        upcastDice: 0,
        addAbilityMod: false,
        targeting: { kind: 'area', side: 'ally', maxTargets: 5, range: 30 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'sheetEffect',
                duration: { amount: 1, unit: 'day' },
                restBenefit: 'short',
                heal: '2d8',
                upcastHeal: '1d8',
            },
        ],
    },
    // d8 per target: 1-5 damage rays, 6 restrains (3 saves, then petrified), 7 blinds (a failed save at the caster's next turn start banishes for good); the 8 ("two rays") is approximated by a uniform pick over 1-7
    'srd-2024_prismatic-spray': {
        dice: 12,
        dieSides: 6,
        upcastDice: 0,
        resolution: { kind: 'save', ability: 'dexterity', onSuccess: 'half' },
        spellEffects: [
            {
                kind: 'randomOf',
                perTarget: true,
                options: [
                    ...DAMAGE_RAYS.map(
                        (damageType): NonRandomEffect => ({
                            kind: 'dealDamage',
                            amount: { spellRoll: 100 },
                            damageType,
                        })
                    ),
                    {
                        kind: 'applyCondition',
                        condition: 'restrained',
                        duration: rounds(SPELL_DURATION),
                        saveEnds: {
                            ability: 'constitution',
                            tally: {
                                successes: 3,
                                failures: 3,
                                onFail: [{ condition: 'petrified' }],
                            },
                        },
                    },
                    {
                        kind: 'applyCondition',
                        condition: 'blinded',
                        duration: rounds(2),
                        saveEnds: {
                            ability: 'wisdom',
                            when: 'sourceTurnStart',
                            tally: {
                                successes: 1,
                                failures: 1,
                                onFail: [{ leaveMap: 'banish' }],
                            },
                        },
                    },
                ],
            },
        ],
    },
    'srd-2024_revivify': {
        targeting: { kind: 'allyDead', range: 5 },
        resolution: { kind: 'auto' },
        spellEffects: [{ kind: 'heal', amount: 1, revive: true }],
    },
    'srd-2024_web': {
        ...NO_DAMAGE,
        targeting: cube(20, 60, {
            rounds: SPELL_DURATION,
            terrain: ['difficult'],
            side: 'all',
            burnsOn: ['fire'],
            onEnter: saveRestrained('dexterity'),
            onTurnStart: saveRestrained('dexterity'),
        }),
        resolution: { kind: 'save', ability: 'dexterity', onSuccess: 'none' },
        spellEffects: [restrain],
    },
    'srd-2024_entangle': {
        ...NO_DAMAGE,
        targeting: cube(20, 90, {
            rounds: SPELL_DURATION,
            terrain: ['difficult'],
            side: 'all',
        }),
        resolution: { kind: 'save', ability: 'strength', onSuccess: 'none' },
        spellEffects: [restrain],
    },
    'srd-2024_longstrider': {
        targeting: { kind: 'ally', range: 5 },
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'speed',
                flat: 10,
                duration: rounds(SPELL_DURATION),
            },
        ],
        upcastTargets: 1,
    },
    'srd-2024_blur': {
        targeting: { kind: 'self' },
        spellEffects: [
            {
                kind: 'flag',
                flag: 'disadvantageForAttackers',
                duration: rounds(10),
            },
        ],
    },
    'srd-2024_mirror-image': {
        targeting: { kind: 'self' },
        spellEffects: [
            {
                kind: 'flag',
                flag: 'disadvantageForAttackers',
                duration: rounds(10),
            },
        ],
    },
    'srd-2024_greater-invisibility': {
        targeting: { kind: 'ally', range: 5 },
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'invisible',
                duration: rounds(10),
            },
        ],
    },
    'srd-2024_invisibility': {
        targeting: { kind: 'ally', range: 5 },
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'invisible',
                duration: rounds(SPELL_DURATION),
            },
            ...endsOnOwnAction(SPELL_DURATION, true),
        ],
        upcastTargets: 1,
    },
    'srd-2024_heroism': {
        targeting: { kind: 'ally', range: 5 },
        spellEffects: [
            {
                kind: 'flag',
                flag: 'conditionImmunity',
                conditions: ['frightened'],
                duration: rounds(MINUTE),
            },
            {
                kind: 'hot',
                healPerRound: { formula: 'max(0, cha_mod)' },
                temp: true,
                duration: rounds(MINUTE),
            },
        ],
        upcastTargets: 1,
    },
    'srd-2024_divine-favor': {
        targeting: { kind: 'self' },
        spellEffects: [
            {
                kind: 'damageBonus',
                filter: { kind: 'physical' },
                roll: '+1d4',
                duration: rounds(10),
            },
        ],
    },
    'srd-2024_spiritual-weapon': {
        addAbilityMod: true,
        spellEffects: [
            strike('force'),
            repeatDamage('Spiritual Weapon', 'bonusAction', {
                targeting: { kind: 'enemy', range: 60 },
                resolution: { kind: 'attack' },
                dice: 1,
                dieSides: 8,
                upcastDice: 1,
                addAbilityMod: true,
                effects: [strike('force')],
            }),
        ],
    },
    'srd-2024_scorching-ray': {
        targeting: {
            kind: 'area',
            side: 'enemy',
            maxTargets: 3,
            range: 120,
            projectiles: true,
        },
        upcastTargets: 1,
        fixedDice: true,
    },
    'srd-2024_eldritch-blast': {
        targeting: { kind: 'enemy', range: 120, projectiles: true },
        fixedDice: true,
    },
    'srd-2024_chain-lightning': { upcastTargets: 1 },

    // Open5e rows of these spells carry another spell's numbers (Freedom of Movement has Freezing Sphere's 10d6 cold)
    'srd-2024_freedom-of-movement': {
        ...NO_DAMAGE,
        targeting: { kind: 'ally', range: 5 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'flag',
                flag: 'conditionImmunity',
                conditions: ['restrained', 'grappled'],
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    // self-range in the SRD, but the effect lands on a target
    'srd-2024_eyebite': { targeting: { kind: 'enemy', range: 60 } },
    'srd-2024_sunbeam': {
        targeting: {
            kind: 'template',
            shape: 'line',
            size: 60,
            side: 'enemy',
            maxTargets: 20,
        },
    },
    // the caster's own psychic damage is the real price of the spell
    'srd-2024_contact-other-plane': { targeting: { kind: 'self' } },
    'srd-2024_hex': {
        ...NO_DAMAGE,
        targeting: { kind: 'enemy', range: 90 },
        resolution: { kind: 'auto' },
        spellEffects: [
            abilityChecks('checkDisadvantage'),
            { kind: 'mark', markId: 'hex', duration: rounds(SPELL_DURATION) },
            {
                kind: 'damageBonus',
                filter: { kind: 'all' },
                roll: '+1d6',
                perMark: 'hex',
                target: 'self',
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_hunters-mark': {
        ...NO_DAMAGE,
        targeting: { kind: 'enemy', range: 90 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'mark',
                markId: 'hunters-mark',
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'damageBonus',
                filter: { kind: 'physical' },
                roll: '+1d6',
                perMark: 'hunters-mark',
                target: 'self',
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_barkskin': {
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                atLeast: 17,
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_stoneskin': {
        spellEffects: [
            resist('bludgeoning'),
            resist('piercing'),
            resist('slashing'),
        ],
    },
    'srd-2024_protection-from-poison': {
        spellEffects: [
            { kind: 'cleanse', conditions: ['poisoned'] },
            {
                kind: 'flag',
                flag: 'saveAdvantage',
                abilities: 'all',
                vsConditions: ['poisoned'],
                duration: rounds(HOUR),
            },
            resist('poison', 50, HOUR),
        ],
    },
    'srd-2024_enhance-ability': {
        spellEffects: [abilityChecks('checkAdvantage')],
    },
    'srd-2024_magic-weapon': {
        spellEffects: [
            {
                kind: 'weaponOverride',
                target: 'targets',
                appliesTo: 'all',
                attackBonus: 1,
                damageBonus: 1,
                upcastEvery: 2,
                magical: true,
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_fly': {
        spellEffects: [
            {
                kind: 'movementMode',
                mode: 'fly',
                feet: 60,
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'movementMode',
                mode: 'hover',
                duration: rounds(SPELL_DURATION),
            },
        ],
        upcastTargets: 1,
    },
    'srd-2024_expeditious-retreat': {
        targeting: { kind: 'self' },
        spellEffects: [
            {
                kind: 'grantAction',
                extraActions: 1,
                only: ['dash'],
                target: 'self',
            },
            {
                kind: 'flag',
                flag: 'cunningAction',
                actions: ['dash'],
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_resistance': {
        spellEffects: [
            {
                kind: 'chooseOne',
                options: RESISTANCE_TYPES.map(
                    (damageType): NonRandomEffect => ({
                        kind: 'flag',
                        flag: 'damageReduction',
                        amount: '1d4',
                        damageTypes: [damageType],
                        perTurn: 1,
                        duration: rounds(10),
                    })
                ),
            },
        ],
    },
    'srd-2024_guidance': {
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'checkBonus',
                roll: '+1d4',
                duration: rounds(10),
            },
        ],
    },
    'srd-2024_protection-from-evil-and-good': {
        spellEffects: [
            {
                kind: 'flag',
                flag: 'disadvantageForAttackers',
                vsCreatureTypes: [
                    'aberration',
                    'celestial',
                    'elemental',
                    'fey',
                    'fiend',
                    'undead',
                ],
                duration: rounds(SPELL_DURATION),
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
        ],
        ingredients: [
            {
                name: 'Platinum rings',
                qty: 2,
                minGp: 50,
                consumed: false,
                focus: false,
            },
        ],
    },
    'srd-2024_mind-blank': {
        spellEffects: [
            {
                kind: 'flag',
                flag: 'conditionImmunity',
                conditions: ['charmed'],
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_foresight': {
        spellEffects: [
            {
                kind: 'flag',
                flag: 'advantage',
                attackKind: 'all',
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'flag',
                flag: 'saveAdvantage',
                abilities: 'all',
                duration: rounds(SPELL_DURATION),
            },
            {
                kind: 'flag',
                flag: 'disadvantageForAttackers',
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_beacon-of-hope': {
        targeting: { kind: 'area', side: 'ally', maxTargets: 20, range: 30 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'flag',
                flag: 'saveAdvantage',
                abilities: ['wisdom'],
                duration: rounds(10),
            },
            { kind: 'flag', flag: 'deathSaveAdvantage', duration: rounds(10) },
            { kind: 'flag', flag: 'healMaximize', duration: rounds(10) },
        ],
    },
    'srd-2024_enlargereduce': {
        targeting: { kind: 'ally', range: 30 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'chooseOne',
                options: [
                    sizeShift('enlarge', '+1d4', true),
                    sizeShift('reduce', '-1d4', false),
                ],
            },
        ],
    },
    'srd-2024_lesser-restoration': {
        spellEffects: [
            {
                kind: 'chooseOne',
                options: ['blinded', 'deafened', 'paralyzed', 'poisoned'].map(
                    (condition): ChooseOneOption => ({
                        kind: 'cleanse',
                        conditions: [condition],
                    })
                ),
            },
        ],
    },
    'srd-2024_greater-restoration': {
        spellEffects: [
            {
                kind: 'chooseOne',
                options: [
                    { kind: 'cleanse', exhaustion: 1 },
                    { kind: 'cleanse', conditions: ['charmed'] },
                    { kind: 'cleanse', conditions: ['petrified'] },
                    { kind: 'cleanse', spellIds: CURSE_SPELLS },
                    { kind: 'cleanse', reductions: true },
                ],
            },
        ],
    },
    'srd-2024_ray-of-enfeeblement': {
        resolution: {
            kind: 'save',
            ability: 'constitution',
            onSuccess: 'none',
            onSuccessEffects: [
                {
                    kind: 'flag',
                    flag: 'disadvantage',
                    consumeOn: 'ownAttack',
                    duration: rounds(1),
                },
            ],
        },
        spellEffects: [
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: rounds(MINUTE),
                saveEnds: { ability: 'constitution' },
                modifiers: [
                    {
                        kind: 'flag',
                        flag: 'disadvantage',
                        attackAbility: 'strength',
                    },
                    {
                        kind: 'damageBonus',
                        filter: { kind: 'all' },
                        roll: '-1d8',
                    },
                    {
                        kind: 'flag',
                        flag: 'saveDisadvantage',
                        abilities: ['strength'],
                    },
                    {
                        kind: 'flag',
                        flag: 'checkDisadvantage',
                        skills: ['athletics'],
                    },
                ],
                ability: {
                    id: 'ray-of-enfeeblement',
                    name: 'Ray of Enfeeblement',
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'note',
                            text: 'Enfeebled: Disadvantage on Strength-based tests, damage rolls lose 1d8.',
                        },
                    ],
                },
            },
        ],
    },
    'srd-2024_hideous-laughter': {
        resolution: { kind: 'save', ability: 'wisdom', onSuccess: 'none' },
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'prone',
                duration: rounds(10),
                saveEnds: { ability: 'wisdom' },
            },
            {
                kind: 'applyCondition',
                condition: 'incapacitated',
                duration: rounds(10),
                saveEnds: { ability: 'wisdom' },
            },
            repeatSaveOnDamage(),
        ],
    },
    'srd-2024_blindnessdeafness': {
        resolution: {
            kind: 'save',
            ability: 'constitution',
            onSuccess: 'none',
        },
        spellEffects: [
            {
                kind: 'chooseOne',
                options: ['blinded', 'deafened'].map(
                    (condition): NonRandomEffect => ({
                        kind: 'applyCondition',
                        condition,
                        duration: rounds(10),
                        saveEnds: { ability: 'constitution' },
                    })
                ),
            },
        ],
        upcastTargets: 1,
    },
    'srd-2024_maze': {
        targeting: { kind: 'enemy', range: 60 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'leaveMap',
                mode: 'banish',
                duration: rounds(SPELL_DURATION),
                escape: { ability: 'intelligence', dc: 20 },
            },
        ],
    },
    'srd-2024_banishment': {
        spellEffects: [
            {
                kind: 'leaveMap',
                mode: 'banish',
                duration: rounds(10),
            },
        ],
    },
    'srd-2024_imprisonment': {
        spellEffects: [
            {
                kind: 'leaveMap',
                mode: 'banish',
                duration: rounds(14400),
            },
        ],
    },
    'srd-2024_telekinesis': {
        spellEffects: [
            { kind: 'push', feet: 30, from: 'caster', mode: 'toCell' },
            {
                kind: 'applyCondition',
                condition: 'restrained',
                duration: rounds(2),
            },
        ],
    },
    'srd-2024_protection-from-energy': {
        spellEffects: [
            {
                kind: 'chooseOne',
                options: ['acid', 'cold', 'fire', 'lightning', 'thunder'].map(
                    (type) => resist(type)
                ),
            },
        ],
    },
    'srd-2024_harm': {
        spellEffects: [
            strike('necrotic'),
            {
                kind: 'maxHpBoost',
                reduce: true,
                fromDamageDealt: true,
                amount: { percentOf: 'eventDamage', value: 100 },
            },
        ],
    },
    // turns 2-10 fire from the caster's turn start; the later turns' difficult terrain and obscuring are not modelled
    'srd-2024_storm-of-vengeance': {
        targeting: sphere(300, 600, {
            rounds: MINUTE,
            side: 'all',
            onRound: [
                {
                    round: 2,
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: '4d6',
                            damageType: 'acid',
                        },
                    ],
                },
                {
                    round: 3,
                    save: { ability: 'dexterity' },
                    saveHalf: true,
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: '10d6',
                            damageType: 'lightning',
                        },
                    ],
                },
                {
                    round: 4,
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: '2d6',
                            damageType: 'bludgeoning',
                        },
                    ],
                },
                ...[5, 6, 7, 8, 9, 10].map((round) => ({
                    round,
                    effects: [
                        {
                            kind: 'dealDamage' as const,
                            amount: '1d6',
                            damageType: 'cold',
                        },
                    ],
                })),
            ],
        }),
        resolution: {
            kind: 'save',
            ability: 'constitution',
            onSuccess: 'none',
        },
        spellEffects: [
            strike('thunder'),
            {
                kind: 'applyCondition',
                condition: 'deafened',
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    // the wall drifts 50 ft away each turn; its fading height, per-round damage decay and swimming rules are not modelled
    'srd-2024_tsunami': {
        targeting: wall(300, 600, {
            rounds: 6,
            side: 'all',
            move: { feet: 50, by: 'drift' },
            onEnter: {
                save: { ability: 'strength' },
                saveHalf: true,
                effects: [
                    {
                        kind: 'dealDamage',
                        amount: '5d10',
                        damageType: 'bludgeoning',
                    },
                ],
            },
        }),
    },
    'srd-2024_pass-without-trace': {
        targeting: { kind: 'area', side: 'ally', maxTargets: 20, range: 30 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'checkBonus',
                skill: 'stealth',
                flat: 10,
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_holy-aura': {
        targeting: { kind: 'area', side: 'ally', maxTargets: 20, range: 30 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'grantAbility',
                target: 'targets',
                useCasterDc: true,
                duration: rounds(10),
                ability: {
                    id: 'holy-aura-retribution',
                    name: 'Holy Aura',
                    trigger: { event: 'hit', role: 'target', attackKind: 'melee' },
                    condition: {
                        type: 'targetCreatureType',
                        who: 'eventActor',
                        types: ['fiend', 'undead'],
                    },
                    save: { ability: 'constitution', dc: 15 },
                    effects: [
                        {
                            kind: 'applyCondition',
                            condition: 'blinded',
                            duration: rounds(1),
                            target: 'eventActor',
                        },
                    ],
                },
            },
            {
                kind: 'flag',
                flag: 'disadvantageForAttackers',
                duration: rounds(10),
            },
            {
                kind: 'flag',
                flag: 'saveAdvantage',
                abilities: 'all',
                duration: rounds(10),
            },
        ],
    },
    'srd-2024_blink': {
        spellEffects: [
            {
                kind: 'grantAbility',
                target: 'self',
                duration: rounds(MINUTE),
                ability: {
                    id: 'blink',
                    name: 'Blink',
                    trigger: { event: 'turnEnd' },
                    limits: { chance: 50 },
                    effects: [
                        {
                            kind: 'leaveMap',
                            mode: 'ethereal',
                            duration: rounds(1),
                        },
                    ],
                },
            },
        ],
    },
    'srd-2024_shocking-grasp': {
        spellEffects: [
            strike('lightning'),
            {
                kind: 'applyCondition',
                condition: 'no_free_attacks',
                duration: rounds(1),
            },
        ],
    },
    'srd-2024_chill-touch': {
        spellEffects: [
            strike('necrotic'),
            {
                kind: 'flag',
                flag: 'noHealing',
                duration: rounds(1),
            },
        ],
    },

    // the cast picks the damage type; orb leaps and the d8-explosion are left to the DM
    'srd-2024_chromatic-orb': {
        dice: 3,
        dieSides: 8,
        upcastDice: 1,
        targeting: { kind: 'enemy', range: 90 },
        resolution: { kind: 'attack' },
        spellEffects: [
            damageChoice([
                'acid',
                'cold',
                'fire',
                'lightning',
                'poison',
                'thunder',
            ]),
        ],
    },
    // spellcasting modifier is Charisma
    'srd-2024_sorcerous-burst': {
        casting: { text: 'action', exploding: { max: { formula: 'cha_mod' } } },
        dice: 1,
        dieSides: 8,
        targeting: { kind: 'enemy', range: 120 },
        resolution: { kind: 'attack' },
        spellEffects: [
            damageChoice([
                'acid',
                'cold',
                'fire',
                'lightning',
                'poison',
                'psychic',
                'thunder',
            ]),
        ],
    },
    // cast right before the hit: the extra dice ride on the next melee hit of the turn
    'srd-2024_divine-smite': {
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        spellEffects: [
            smite(
                '2d8',
                'radiant',
                { upcastDice: 1, maxDice: 5 },
                { extraVs: { creatureTypes: ['fiend', 'undead'], dice: '1d8' } }
            ),
        ],
    },
    'srd-2024_shining-smite': {
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        spellEffects: [
            smite(
                '2d6',
                'radiant',
                { upcastDice: 1 },
                {
                    onHit: [
                        {
                            kind: 'flag',
                            flag: 'advantageForAttackers',
                            duration: rounds(MINUTE),
                        },
                        {
                            kind: 'flag',
                            flag: 'revealed',
                            duration: rounds(MINUTE),
                        },
                        {
                            kind: 'emitLight',
                            bright: 5,
                            dim: 0,
                            duration: rounds(MINUTE),
                        },
                    ],
                }
            ),
        ],
    },
    // the CON save only guards the held item: the opening damage is automatic, the bonus-action repeat is a grant
    // 2d4 + 4 temp HP; the +5 per slot level above 1 stays manual
    'srd-2024_false-life': {
        dice: 2,
        dieSides: 4,
        damageBonus: 4,
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        spellEffects: [
            { kind: 'tempHp', amount: { spellRoll: 100 }, target: 'self' },
        ],
    },
    'extra_armor-of-agathys': {
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'tempHp',
                amount: 5,
                upcastAmount: 5,
                target: 'self',
            },
            {
                kind: 'flag',
                flag: 'thorns',
                damage: 5,
                damageType: 'cold',
                attackKinds: ['melee'],
                whileTempHp: true,
                upcastDamage: 5,
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_heat-metal': {
        resolution: { kind: 'auto' },
        spellEffects: [
            strike('fire'),
            repeatDamage('Heat Metal', 'bonusAction', {
                targeting: { kind: 'enemy', range: 60 },
                resolution: { kind: 'auto' },
                dice: 2,
                dieSides: 8,
                upcastDice: 1,
                effects: [strike('fire')],
            }),
        ],
    },
    'srd-2024_disintegrate': { damageBonus: 40 },
    'srd-2024_finger-of-death': {
        damageBonus: 30,
        spellEffects: [
            strike('necrotic'),
            {
                kind: 'when',
                if: {
                    type: 'all',
                    conditions: [
                        { type: 'targetDead' },
                        {
                            type: 'targetCreatureType',
                            types: ['humanoid'],
                        },
                    ],
                },
                then: [
                    {
                        kind: 'summon',
                        unitId: 'srd-2024_zombie',
                        at: 'target',
                    },
                ],
            },
        ],
    },
    'srd-2024_hypnotic-pattern': {
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'charmed',
                duration: rounds(10),
                breakOnDamage: true,
                endsOn: ['allyHelp'],
            },
            {
                kind: 'applyCondition',
                condition: 'incapacitated',
                duration: rounds(10),
                breakOnDamage: true,
                endsOn: ['allyHelp'],
            },
            {
                kind: 'modifyStat',
                stat: 'speed',
                percent: -100,
                duration: rounds(10),
            },
        ],
    },
    'srd-2024_power-word-kill': {
        spellEffects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'psychic',
                killIfHpAtMost: 100,
            },
        ],
    },
    'srd-2024_power-word-heal': {
        spellEffects: [
            { kind: 'heal', amount: { percentOf: 'maxHp', value: 100 } },
            { kind: 'cleanse', includeConditions: true },
        ],
    },
    'srd-2024_regenerate': {
        spellEffects: [
            { kind: 'heal', amount: '4d8' },
            { kind: 'heal', amount: 15 },
            { kind: 'hot', healPerRound: 1, duration: rounds(SPELL_DURATION) },
        ],
    },
    'srd-2024_fire-shield': {
        ...NO_DAMAGE,
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'chooseOne',
                options: [
                    fireShield('warm', 'cold', 'fire'),
                    fireShield('chill', 'fire', 'cold'),
                ],
            },
        ],
    },
    'srd-2024_aura-of-life': { spellEffects: [resist('necrotic')] },

    // spikes hurt on entering the zone, not per 5 feet moved
    'srd-2024_fog-cloud': {
        ...NO_DAMAGE,
        targeting: sphere(20, 120, {
            rounds: HOUR,
            terrain: ['obscured'],
            side: 'all',
            gas: true,
        }),
    },
    'srd-2024_darkness': {
        ...NO_DAMAGE,
        targeting: sphere(15, 60, {
            rounds: TEN_MINUTES,
            light: 'darkness',
            side: 'all',
        }),
    },
    'srd-2024_true-strike': { ingredients: [] },
    'srd-2024_gentle-repose': {
        ingredients: [
            {
                name: 'Copper pieces',
                qty: 2,
                minGp: 0.02,
                consumed: true,
                focus: false,
            },
        ],
    },
    'srd-2024_spike-growth': {
        ...NO_DAMAGE,
        targeting: sphere(20, 150, {
            rounds: TEN_MINUTES,
            terrain: ['difficult'],
            side: 'all',
            onMove: {
                perFeet: 5,
                effects: [
                    {
                        kind: 'dealDamage',
                        amount: '2d4',
                        damageType: 'piercing',
                    },
                ],
            },
        }),
    },
    // the gale stops arrows and bolts but not creatures; Small flyers, gas and hurled boulders are not modelled
    'srd-2024_wind-wall': {
        targeting: wall(50, 120, {
            rounds: SPELL_DURATION,
            side: 'all',
            blocksMissiles: { groups: ['ammunition', 'thrown'] },
        }),
        spellEffects: [strike('bludgeoning')],
    },
    'srd-2024_gust-of-wind': {
        ...NO_DAMAGE,
        targeting: wall(60, 60, {
            rounds: SPELL_DURATION,
            side: 'all',
            move: { feet: 60, by: 'bonusAction' },
            onTurnEnd: {
                save: { ability: 'strength' },
                effects: [{ kind: 'push', feet: 15, from: 'caster' }],
            },
        }),
        resolution: { kind: 'save', ability: 'strength', onSuccess: 'none' },
        spellEffects: [{ kind: 'push', feet: 15, from: 'caster' }],
    },
    // the panels become a 100-foot line of wall cells; its immunity to damage and dispel is not modelled
    'srd-2024_wall-of-force': {
        ...NO_DAMAGE,
        targeting: {
            kind: 'template',
            shape: 'line',
            size: 100,
            side: 'enemy',
            maxTargets: 1,
            range: 120,
        },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'createTerrain',
                terrain: 'wall',
                shape: 'cell',
                cells: 20,
                rounds: SPELL_DURATION,
            },
        ],
    },
    // zone triggers roll the cast dice again (upcast included); terrain, 10-ft cloud drift and moving the sphere are not modelled
    'srd-2024_spirit-guardians': {
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'anchoredZone',
                radiusFeet: 15,
                side: 'enemies',
                excludeBearer: true,
                onEnter: areaSave('wisdom', 'radiant'),
                onTurnStart: areaSave('wisdom', 'radiant'),
                duration: rounds(TEN_MINUTES),
            },
        ],
    },
    'srd-2024_flaming-sphere': {
        ...NO_DAMAGE,
        dice: 2,
        dieSides: 6,
        upcastDice: 1,
        targeting: {
            kind: 'template',
            shape: 'circle',
            size: 5,
            side: 'all',
            maxTargets: 20,
            exact: true,
            range: 60,
        },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'summonInline',
                name: 'Flaming Sphere',
                speed: 30,
                size: 'medium',
                ac: 10,
                hp: null,
                count: 1,
                aura: {
                    radiusFeet: 5,
                    side: 'all',
                    onEnter: areaSave('dexterity', 'fire'),
                    onTurnStart: areaSave('dexterity', 'fire'),
                },
                duration: rounds(MINUTE),
            },
            // the caster (its controller) rolls the sphere as a bonus action; contact saves come from the aura's onEnter
            repeatDamage('Move Flaming Sphere', 'bonusAction', {
                targeting: {
                    kind: 'template',
                    shape: 'circle',
                    size: 5,
                    side: 'all',
                    maxTargets: 1,
                    exact: true,
                    range: 120,
                },
                resolution: { kind: 'auto' },
                dice: 0,
                moveSummonFeet: 30,
                effects: [
                    {
                        kind: 'note',
                        text: 'The sphere rolls across the ground.',
                    },
                ],
            }),
        ],
    },
    'srd-2024_call-lightning': {
        targeting: {
            kind: 'template',
            shape: 'circle',
            size: 5,
            side: 'all',
            maxTargets: 20,
            exact: true,
            range: 120,
        },
        spellEffects: [
            strike('lightning'),
            repeatDamage('Call Lightning', 'action', {
                targeting: {
                    kind: 'template',
                    shape: 'circle',
                    size: 5,
                    side: 'all',
                    maxTargets: 20,
                    exact: true,
                    range: 120,
                },
                resolution: {
                    kind: 'save',
                    ability: 'dexterity',
                    onSuccess: 'half',
                },
                dice: 3,
                dieSides: 10,
                upcastDice: 1,
                effects: [strike('lightning')],
            }),
        ],
    },
    'srd-2024_cloudkill': {
        targeting: sphere(20, 120, {
            rounds: TEN_MINUTES,
            terrain: ['obscured'],
            side: 'all',
            gas: true,
            move: { feet: 10, by: 'drift' },
            onEnter: areaSave('constitution', 'poison'),
            onTurnEnd: areaSave('constitution', 'poison'),
        }),
    },
    'srd-2024_insect-plague': {
        targeting: sphere(20, 300, {
            rounds: TEN_MINUTES,
            terrain: ['difficult'],
            side: 'all',
            onEnter: areaSave('constitution', 'piercing'),
            onTurnEnd: areaSave('constitution', 'piercing'),
        }),
    },
    'srd-2024_incendiary-cloud': {
        targeting: sphere(20, 150, {
            rounds: MINUTE,
            terrain: ['obscured'],
            side: 'all',
            gas: true,
            move: { feet: 10, by: 'drift', steer: true },
            onEnter: areaSave('dexterity', 'fire'),
            onTurnEnd: areaSave('dexterity', 'fire'),
        }),
    },
    // after the opening save the wall burns whoever enters or ends a turn in it; the one-sided 10-ft heat is not modelled
    'srd-2024_wall-of-fire': {
        targeting: {
            kind: 'template',
            shape: 'line',
            size: 60,
            side: 'all',
            maxTargets: 20,
            range: 120,
            zone: {
                rounds: MINUTE,
                side: 'all',
                onEnter: { effects: [strike('fire')] },
                onTurnEnd: { effects: [strike('fire')] },
            },
        },
    },
    // heals half of the damage dealt; the repeat is an action on a later turn
    'srd-2024_vampiric-touch': {
        spellEffects: [
            strike('necrotic'),
            vampiricHeal,
            repeatDamage('Vampiric Touch', 'action', {
                targeting: { kind: 'enemy', range: 5 },
                resolution: { kind: 'attack' },
                dice: 3,
                dieSides: 6,
                upcastDice: 1,
                effects: [strike('necrotic'), vampiricHeal],
            }),
        ],
    },
    // secondary effects of attack/save spells; a miss or a passed save skips them
    // the shard explodes hit or miss: the Dex burst is independent of the attack roll
    'srd-2024_ice-knife': {
        spellEffects: [
            strike('piercing'),
            {
                kind: 'burst',
                radiusFeet: 5,
                dice: '2d6',
                upcastDice: 1,
                trigger: {
                    save: { ability: 'dexterity' },
                    effects: [
                        strike('cold'),
                    ],
                },
            },
        ],
    },
    'srd-2024_guiding-bolt': {
        spellEffects: [
            strike('radiant'),
            {
                kind: 'flag',
                flag: 'advantageForAttackers',
                duration: rounds(1),
            },
        ],
    },
    'srd-2024_ray-of-sickness': {
        spellEffects: [
            strike('poison'),
            {
                kind: 'applyCondition',
                condition: 'poisoned',
                duration: rounds(2),
            },
        ],
    },
    'srd-2024_thunderwave': {
        spellEffects: [
            strike('thunder'),
            { kind: 'push', feet: 10, from: 'caster' },
        ],
    },
    // per-target components are priced for one target; the stock check is a floor, not a count of targets
    'srd-2024_astral-projection': {
        ingredients: [gp('Jacinth', 1000, true), gp('Silver bar', 100, true)],
    },
    'srd-2024_clone': {
        ingredients: [
            gp('Diamond', 1000, true),
            gp('Sealable vessel', 2000, false),
        ],
    },
    'srd-2024_legend-lore': {
        ingredients: [
            gp('Incense', 250, true),
            gp('Ivory strips', 50, false, 4),
        ],
    },
    'srd-2024_secret-chest': {
        ingredients: [
            gp('Chest of rare materials', 5000, false),
            gp('Tiny replica of the chest', 50, false),
        ],
    },
    'srd-2024_create-undead': {
        ingredients: [gp('Black onyx stone', 150, false)],
    },
    // everyone inside, the caster included, loses spellcasting and ongoing spell bonuses to attacks, saves and damage; AC and speed buffs, magic items and area suppression stay manual
    'srd-2024_antimagic-field': {
        ...NO_DAMAGE,
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'anchoredZone',
                radiusFeet: 10,
                side: 'all',
                onEnter: noCasting,
                onTurnStart: noCasting,
                suppress: 'magic',
                endsWhenStartOutside: true,
                duration: rounds(SPELL_DURATION),
            },
        ],
    },

    // persistent areas: the cast resolves once, then the zone re-triggers on entry and at the end of a turn
    'srd-2024_moonbeam': {
        targeting: sphere(5, 120, {
            rounds: SPELL_DURATION,
            side: 'all',
            move: { feet: 60, by: 'action' },
            onEnter: areaSave('constitution', 'radiant'),
            onTurnEnd: areaSave('constitution', 'radiant'),
        }),
    },
    'srd-2024_stinking-cloud': {
        ...NO_DAMAGE,
        targeting: sphere(20, 90, {
            rounds: SPELL_DURATION,
            terrain: ['obscured'],
            side: 'all',
            gas: true,
            onTurnStart: {
                save: { ability: 'constitution' },
                effects: [
                    timed('poisoned'),
                    timed('skip_action'),
                    timed('no_bonus_action'),
                ],
            },
        }),
        resolution: { kind: 'auto' },
    },
    'srd-2024_sleet-storm': {
        ...NO_DAMAGE,
        resolution: { kind: 'auto' },
        targeting: sphere(20, 150, {
            rounds: SPELL_DURATION,
            terrain: ['obscured', 'difficult'],
            side: 'all',
            onEnter: sleetStormTrigger,
            onTurnStart: sleetStormTrigger,
        }),
    },
    'srd-2024_grease': {
        ...NO_DAMAGE,
        targeting: cube(10, 60, {
            rounds: SPELL_DURATION,
            terrain: ['difficult'],
            side: 'all',
            onEnter: pronePerSave,
            onTurnEnd: pronePerSave,
        }),
        spellEffects: [timed('prone')],
    },
    'srd-2024_black-tentacles': {
        targeting: cube(20, 90, {
            rounds: SPELL_DURATION,
            terrain: ['difficult'],
            side: 'all',
            onEnter: strengthGrab,
            onTurnEnd: strengthGrab,
        }),
        spellEffects: [strike('bludgeoning'), restrain],
    },
    'srd-2024_blade-barrier': {
        targeting: wall(100, 90, {
            rounds: SPELL_DURATION,
            terrain: ['difficult'],
            side: 'all',
            onEnter: areaSave('dexterity', 'force'),
            onTurnEnd: areaSave('dexterity', 'force'),
        }),
        spellEffects: [
            strike('force'),
            {
                kind: 'createTerrain',
                terrain: 'difficult',
                shape: 'cell',
                cells: 20,
                rounds: SPELL_DURATION,
                cover: 'threeQuarters',
            },
        ],
    },
    'srd-2024_wall-of-thorns': {
        targeting: wall(60, 120, {
            rounds: SPELL_DURATION,
            terrain: ['difficult', 'blocksSight'],
            side: 'all',
            onEnter: areaSave('dexterity', 'slashing'),
            onTurnEnd: areaSave('dexterity', 'slashing'),
        }),
        spellEffects: [strike('piercing')],
    },
    // 10-ft panels carry AC 12 / 30 hp with SRD vulnerability and immunities; a destroyed panel leaves frigid air (Con save, 5d6 cold, half on a success; +1d6 per level)
    'srd-2024_wall-of-ice': {
        targeting: {
            kind: 'template',
            shape: 'line',
            size: 100,
            side: 'all',
            maxTargets: 20,
            range: 120,
        },
        spellEffects: [
            strike('cold'),
            {
                kind: 'createTerrain',
                terrain: 'wall',
                shape: 'cell',
                cells: 20,
                rounds: SPELL_DURATION,
                segment: {
                    feet: 10,
                    ac: 12,
                    hp: { formula: '30' },
                    vulnerable: ['fire'],
                    immune: ['cold', 'poison', 'psychic'],
                    remnant: {
                        save: { ability: 'constitution' },
                        saveHalf: true,
                        upcastDice: 1,
                        effects: [
                            {
                                kind: 'when',
                                if: { type: 'saveResult', result: 'fail' },
                                then: [
                                    {
                                        kind: 'dealDamage',
                                        amount: '5d6',
                                        damageType: 'cold',
                                    },
                                ],
                            },
                            {
                                kind: 'when',
                                if: { type: 'saveResult', result: 'success' },
                                then: [
                                    {
                                        kind: 'dealDamage',
                                        amount: { formula: 'floor(5d6/2)' },
                                        damageType: 'cold',
                                    },
                                ],
                            },
                        ],
                    },
                },
            },
        ],
    },
    'srd-2024_earthquake': {
        ...NO_DAMAGE,
        resolution: { kind: 'save', ability: 'dexterity', onSuccess: 'none' },
        targeting: sphere(100, 500, {
            rounds: SPELL_DURATION,
            terrain: ['difficult'],
            side: 'all',
            onEnter: sleetStormTrigger,
            onTurnStart: sleetStormTrigger,
        }),
        spellEffects: [timed('prone'), { kind: 'breakConcentration' }],
    },
    'srd-2024_ice-storm': {
        targeting: sphere(20, 300, {
            rounds: 2,
            terrain: ['difficult'],
            side: 'all',
        }),
        spellEffects: [
            strike('bludgeoning'),
            { kind: 'dealDamage', amount: '4d6', damageType: 'cold' },
        ],
    },
    'srd-2024_conjure-woodland-beings': {
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'anchoredZone',
                radiusFeet: 10,
                side: 'enemies',
                excludeBearer: true,
                onEnter: areaSave('wisdom', 'force'),
                onTurnStart: areaSave('wisdom', 'force'),
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    // the hound bites an enemy within 5 ft at the start of each turn; password and barking stay narrative
    'srd-2024_faithful-hound': {
        targeting: {
            kind: 'template',
            shape: 'circle',
            size: 5,
            side: 'all',
            maxTargets: 1,
            exact: true,
            range: 30,
        },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'summonInline',
                name: 'Faithful Hound',
                size: 'medium',
                ac: 10,
                hp: null,
                count: 1,
                aura: {
                    radiusFeet: 5,
                    side: 'enemies',
                    onEnter: houndBite,
                    onTurnStart: houndBite,
                },
                duration: rounds(SPELL_DURATION),
            },
        ],
    },

    // multi-target and charm
    'srd-2024_mass-healing-word': {
        targeting: { kind: 'area', side: 'ally', maxTargets: 6, range: 60 },
    },
    'srd-2024_mass-suggestion': {
        targeting: { kind: 'area', side: 'enemy', maxTargets: 12, range: 60 },
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'charmed',
                duration: rounds(14400),
                breakOnDamage: true,
                breakOnDamageFrom: 'sourceSide',
            },
            suggestionOrders(14400),
        ],
    },
    'srd-2024_suggestion': {
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'charmed',
                duration: rounds(8 * HOUR),
                breakOnDamage: true,
                breakOnDamageFrom: 'sourceSide',
            },
            suggestionOrders(8 * HOUR),
        ],
    },
    'srd-2024_dominate-person': {
        resolution: FIGHTING_ADVANTAGE_SAVE,
        targeting: {
            kind: 'enemy',
            range: 60,
            filter: { creatureTypes: ['humanoid'] },
        },
        spellEffects: dominateEffects(),
    },
    'srd-2024_dominate-beast': {
        resolution: FIGHTING_ADVANTAGE_SAVE,
        targeting: {
            kind: 'enemy',
            range: 60,
            filter: { creatureTypes: ['beast'] },
        },
        spellEffects: dominateEffects(),
    },
    'srd-2024_dominate-monster': {
        resolution: FIGHTING_ADVANTAGE_SAVE,
        spellEffects: dominateEffects(),
    },
    'srd-2024_animal-friendship': {
        targeting: {
            kind: 'enemy',
            range: 30,
            filter: { creatureTypes: ['beast'] },
        },
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'charmed',
                duration: rounds(14400),
                breakOnDamage: true,
                breakOnDamageFrom: 'sourceSide',
            },
        ],
    },
    'srd-2024_charm-person': {
        targeting: {
            kind: 'enemy',
            range: 30,
            filter: { creatureTypes: ['humanoid'] },
        },
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'charmed',
                duration: rounds(HOUR),
                breakOnDamage: true,
                breakOnDamageFrom: 'sourceSide',
            },
        ],
    },
    'srd-2024_charm-monster': {
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'charmed',
                duration: rounds(HOUR),
                breakOnDamage: true,
                breakOnDamageFrom: 'sourceSide',
            },
        ],
    },
    'srd-2024_hold-person': {
        targeting: {
            kind: 'enemy',
            range: 60,
            filter: { creatureTypes: ['humanoid'] },
        },
    },

    // second damage components and delayed damage
    'srd-2024_flesh-to-stone': {
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'restrained',
                duration: rounds(SPELL_DURATION),
                saveEnds: {
                    ability: 'constitution',
                    tally: {
                        successes: 3,
                        failures: 3,
                        onFail: [{ condition: 'petrified' }],
                    },
                },
            },
        ],
    },
    'srd-2024_contagion': {
        spellEffects: [
            strike('necrotic'),
            {
                kind: 'applyCondition',
                condition: 'poisoned',
                duration: rounds(SPELL_DURATION),
                cureSave: 'constitution',
                saveEnds: {
                    ability: 'constitution',
                    tally: {
                        successes: 3,
                        failures: 3,
                        onFail: [{ condition: 'poisoned' }],
                    },
                },
            },
            {
                kind: 'chooseOne',
                options: [
                    'strength',
                    'dexterity',
                    'constitution',
                    'intelligence',
                    'wisdom',
                    'charisma',
                ].map(
                    (ability): ChooseOneOption => ({
                        kind: 'flag',
                        flag: 'saveDisadvantage',
                        abilities: [ability as 'strength'],
                        duration: rounds(SPELL_DURATION),
                        linkedToCondition: 'poisoned',
                    })
                ),
            },
        ],
    },
    'srd-2024_flame-strike': {
        spellEffects: [strike('fire'), strike('radiant')],
    },
    'srd-2024_meteor-swarm': {
        spellEffects: [strike('fire'), strike('bludgeoning')],
    },
    'srd-2024_vitriolic-sphere': {
        resolution: { kind: 'save', ability: 'dexterity', onSuccess: 'half' },
        spellEffects: [
            strike('acid'),
            {
                kind: 'dot',
                damagePerRound: '5d4',
                damageType: 'acid',
                duration: rounds(1),
                tick: 'turnEnd',
            },
        ],
    },
    'srd-2024_acid-arrow': {
        resolution: { kind: 'attack', halfOnMiss: true },
        spellEffects: [
            strike('acid'),
            {
                kind: 'dot',
                damagePerRound: { spellRoll: 50 },
                damageType: 'acid',
                duration: rounds(1),
            },
        ],
    },
    'srd-2024_prismatic-wall': {
        ...NO_DAMAGE,
        targeting: wall(90, 60, {
            rounds: TEN_MINUTES,
            label: 'Prismatic Wall',
            terrain: ['blocksSight'],
            side: 'enemies',
            onEnter: {
                save: { ability: 'dexterity' },
                saveHalf: true,
                effects: [
                    { kind: 'dealDamage', amount: '12d6', damageType: 'fire' },
                ],
            },
        }),
        resolution: { kind: 'auto' },
    },
    'srd-2024_phantasmal-force': {
        ...NO_DAMAGE,
        targeting: { kind: 'enemy', range: 60 },
        spellEffects: [
            {
                kind: 'dot',
                damagePerRound: '2d8',
                damageType: 'psychic',
                duration: rounds(SPELL_DURATION),
                tick: 'sourceTurnStart',
            },
        ],
    },
    'srd-2024_irresistible-dance': {
        resolution: {
            kind: 'save',
            ability: 'wisdom',
            onSuccess: 'none',
            onSuccessEffects: [
                {
                    kind: 'modifyStat',
                    stat: 'speed',
                    percent: -100,
                    until: 'turnEnd',
                    duration: rounds(1),
                },
            ],
        },
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'charmed',
                duration: rounds(SPELL_DURATION),
                saveEnds: { ability: 'wisdom', by: 'action' },
            },
            {
                kind: 'modifyStat',
                stat: 'speed',
                percent: -100,
                duration: rounds(SPELL_DURATION),
                linkedToCondition: 'charmed',
            },
            {
                kind: 'flag',
                flag: 'disadvantage',
                duration: rounds(SPELL_DURATION),
                linkedToCondition: 'charmed',
            },
            {
                kind: 'flag',
                flag: 'saveDisadvantage',
                abilities: ['dexterity'],
                duration: rounds(SPELL_DURATION),
                linkedToCondition: 'charmed',
            },
            {
                kind: 'flag',
                flag: 'advantageForAttackers',
                duration: rounds(SPELL_DURATION),
                linkedToCondition: 'charmed',
            },
        ],
    },
    'srd-2024_antipathysympathy': {
        targeting: { kind: 'enemy', range: 60 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'anchoredZone',
                radiusFeet: 60,
                side: 'all',
                excludeBearer: true,
                onEnter: {
                    save: { ability: 'wisdom' },
                    effects: [
                        {
                            kind: 'applyCondition',
                            condition: 'frightened',
                            duration: rounds(TEN_MINUTES),
                        },
                    ],
                },
                duration: rounds(SPELL_DURATION),
            },
        ],
    },
    'srd-2024_modify-memory': {
        resolution: FIGHTING_ADVANTAGE_SAVE,
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'charmed',
                duration: rounds(MINUTE),
                breakOnDamage: true,
            },
            {
                kind: 'applyCondition',
                condition: 'incapacitated',
                duration: rounds(MINUTE),
                breakOnDamage: true,
            },
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: rounds(MINUTE),
                ability: {
                    id: 'ends-when-targeted',
                    name: 'Ends when targeted by a spell',
                    trigger: { event: 'spellCast', phase: 'after', role: 'target' },
                    effects: [{ kind: 'endEffect', target: 'self', match: 'grant' }],
                },
            },
            {
                kind: 'note',
                text: 'The caster rewrites one memory; the DM adjudicates the change.',
            },
        ],
    },
};

export const SPELL_OVERRIDES: Record<string, SpellOverride> = {
    ...BASE_SPELL_OVERRIDES,
    ...Object.fromEntries(
        Object.entries(UTILITY_SPELL_OVERRIDES).map(([slug, override]) => [
            slug,
            { ...BASE_SPELL_OVERRIDES[slug], ...override },
        ])
    ),
};

for (const [slug, override] of Object.entries(SPELL_RIDER_OVERRIDES))
    SPELL_OVERRIDES[slug] = { ...SPELL_OVERRIDES[slug], ...override };
