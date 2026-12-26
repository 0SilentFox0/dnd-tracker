import { rounds, SPELL_DURATION } from './durations';
import { repeatSaveOnDamage } from './grants';
import type { SpellOverride } from './spells';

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

export const suggestionOrders = (n: number): SpellEffect => ({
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

export const FIGHTING_ADVANTAGE_SAVE: SpellOverride['resolution'] = {
    kind: 'save',
    ability: 'wisdom',
    onSuccess: 'none',
    saveModeIf: [{ if: { type: 'actorIsEnemy' }, mode: 'advantage' }],
};

export const NO_DAMAGE: SpellOverride = {
    dice: 0,
    dieSides: undefined,
    upcastDice: undefined,
    spellEffects: [],
};

export const CURSE_SPELLS = ['srd-2024_bestow-curse', 'srd-2024_hex'];

export const sizeShift = (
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

export const dominateEffects = (): SpellEffect[] => [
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

export const resist = (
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

export const RESISTANCE_TYPES = [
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

export const damageChoice = (types: string[]): SpellEffect => ({
    kind: 'chooseOne',
    options: types.map(
        (damageType): NonRandomEffect => ({
            kind: 'dealDamage',
            amount: { spellRoll: 100 },
            damageType,
        })
    ),
});

export const smite = (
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

export const sphere = (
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

export const restrain: NonRandomEffect = {
    kind: 'applyCondition',
    condition: 'restrained',
    duration: rounds(SPELL_DURATION),
    escapeDc: true,
};

export const noCasting: ZoneTrigger = {
    effects: [
        {
            kind: 'applyCondition',
            condition: 'disable_spell_casting',
            duration: rounds(1),
        },
    ],
};

export const areaSave = (
    ability: NonNullable<ZoneTrigger['save']>['ability'],
    damageType: string
): ZoneTrigger => ({
    save: { ability },
    saveHalf: true,
    effects: [{ kind: 'dealDamage', amount: { spellRoll: 100 }, damageType }],
});

export const CHECK_SKILLS: Record<string, SkillKey[]> = {
    strength: ['athletics'],
    dexterity: ['acrobatics', 'sleightOfHand', 'stealth'],
    intelligence: ['arcana', 'history', 'investigation', 'nature', 'religion'],
    wisdom: ['animalHandling', 'insight', 'medicine', 'perception', 'survival'],
    charisma: ['deception', 'intimidation', 'performance', 'persuasion'],
};

export const abilityChecks = (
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

export const cube = (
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

export const wall = (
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

export const saveRestrained = (
    ability: 'strength' | 'dexterity'
): ZoneTrigger => ({
    save: { ability },
    effects: [restrain],
});

export const repeatDamage = (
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

export const fireShield = (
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

export const strike = (damageType: string): NonRandomEffect => ({
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType,
});

export const gp = (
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

export const vampiricHeal: NonRandomEffect = {
    kind: 'heal',
    amount: { percentOf: 'eventDamage', value: 50 },
    target: 'self',
};

// sides/targets of popular spells and timed buffs (flat approximations of 1d4 bonuses), checked by hand against SRD 5.2
export const timed = (condition: string): NonRandomEffect => ({
    kind: 'applyCondition',
    condition,
    duration: rounds(1),
});

export const pronePerSave: ZoneTrigger = {
    save: { ability: 'dexterity' },
    effects: [timed('prone')],
};

export const sleetStormTrigger: ZoneTrigger = {
    save: { ability: 'dexterity' },
    effects: [timed('prone'), { kind: 'breakConcentration' }],
};

export const strengthGrab: ZoneTrigger = {
    save: { ability: 'strength' },
    effects: [strike('bludgeoning'), restrain],
};

export const houndBite: ZoneTrigger = {
    save: { ability: 'dexterity' },
    effects: [strike('force')],
};
