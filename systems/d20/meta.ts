import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

const WHOLE_CHALLENGE_RATINGS = Array.from({ length: 30 }, (_, i) => ({
    id: String(i + 1),
    value: i + 1,
}));

const versusActor = (id: string) =>
    ({ id, hide: ['dc'], whose: { against: null } }) as const;

const versus = (id: string, roller: string) =>
    ({ id, hide: ['dc'], whose: { against: roller } }) as const;

const own = (id: string, ...hide: string[]) =>
    ({ id, hide, whose: { named: 'name' } }) as const;

const LOG_SECRETS = [
    own('battleLog.saves.legendaryResist', 'left'),
    own('battleD20.legendary.log.action', 'counter'),
    own('battleD20.legendary.log.run', 'counter'),
    {
        id: 'battleD20.rollMods.missToHit',
        hide: ['after'],
        whose: 'targets',
    },
    versus('battleLog.saves.head', 'name'),
    versus('battleLog.cunning.saved', 'target'),
    versus('battleLog.cunning.failed', 'target'),
    versus('battleD20.mastery.toppleSave', 'target'),
    versus('battleActions.grapple.contestSave', 'target'),
    versus('battleActions.grapple.contestSaveNote', 'target'),
    versusActor('battleActions.grapple.contestDc'),
    versusActor('battleActions.core.hideSpotted'),
    versusActor('battleActions.core.hideHidden'),
    versusActor('battleActions.core.studySeen'),
    versusActor('battleActions.core.studyFooled'),
    versusActor('battleActions.core.stanchStopped'),
    versusActor('battleActions.core.stanchFailed'),
] as const;

const saves = (id: string) => ({ id, needs: 'saves' }) as const;

const slots = (id: string) => ({ id, needs: 'slots' }) as const;

/** Field names and vocabulary words that mean nothing without saving throws or spell slots */
const RULE_NEEDS = [
    saves('save'),
    saves('saveEnds'),
    saves('cureSave'),
    saves('repeatSave'),
    saves('saveAdvantage'),
    saves('saveDisadvantage'),
    saves('autoFailSave'),
    saves('evasion'),
    saves('savingThrow'),
    saves('saveResult'),
    saves('saveResolved'),
    saves('failedSave'),
    saves('escape'),
    saves('fireBurst'),
    slots('restoreSpellSlot'),
    slots('restoreSpellSlotLevels'),
    slots('drainSpellSlot'),
    slots('spellSlots'),
] as const;

export const D20_META = {
    module: 'd20',
    kind: 'base',
    previewSandbox: true,
    freeStrikes: true,
    offers: ['counterBlow', 'opportunity'],
    keys: ['d20'],
    tokens: ['dnd5e'],
    vocabTokens: [
        'pact',
        'hit dice',
        'hit die',
        'short rest',
        'long rest',
        'subclass',
        'multiclass',
        'subrace',
        'exhaustion',
        'cr',
        'challenge rating',
        'd20',
        'proficiency',
        'proficient',
        'cantrip',
        'arcane recovery',
        'attunement',
        'death save',
        'passive perception',
        'ability score',
        'fighting style',
        'weapon mastery',
        'cunning',
        'sneak attack',
        'finesse',
        'evasion',
        'expertise',
        'epic boon',
        'rage',
        'darkvision',
        'barbarian',
        'bard',
        'cleric',
        'druid',
        'paladin',
        'sorcerer',
        'warlock',
    ],
    distance: { unit: 'ft', perCell: 5 },
    i18n: {
        server: ['ruleBookD20'],
        packs: { battle: ['battleD20'] },
        log: ['moraleLog'],
        legacyKeys: {
            // written while the morale module existed
            'battleLog.morale.': 'moraleLog.check.',
            'battleLog.reject.moraleFirst': 'moraleLog.rejectFirst',
            'battleCommon.actionKinds.morale_skip': 'moraleLog.actionKind',
            'abilityRegistry.stats.morale': 'moraleLog.stat',
            'abilityRegistry.summary.effects.changeMorale': 'moraleLog.effect',
            'abilityRegistry.summary.flags.moraleChance':
                'moraleLog.flags.moraleChance',
            'abilityRegistry.summary.flags.noNegativeMorale':
                'moraleLog.flags.noNegativeMorale',
            'abilityRegistry.summary.flags.ignoreMorale':
                'moraleLog.flags.ignoreMorale',
            'abilityRegistry.summary.flags.minMorale':
                'moraleLog.flags.minMorale',
            // written while the retaliation module existed
            'retaliationLog.title': 'battleLog.offTurn.titles.retaliation',
            'retaliationLog.noun': 'battleLog.offTurn.nouns.retaliation',
            'retaliationLog.result': 'battleLog.offTurn.counterResult',
            'retaliationLog.actionKind': 'battleCommon.actionKinds.retaliation',
            'battle.result.retaliation': 'battleLog.offTurn.counterResult',
            'battleD20.attack.thorns': 'battleLog.attack.thorns',
            'battleD20.turn.hotTemp': 'battleLog.turn.hotTemp',
            'battleD20.reject.cannotCast': 'battleLog.reject.cannotCast',
            'battleD20.spellFx.teleport': 'battleLog.spellFx.teleport',
            'battleD20.spellFx.teleportBlocked':
                'battleLog.spellFx.teleportBlocked',
            'battleD20.abilityLog.regenSuppressed':
                'abilityText.log.regenSuppressed',
            'battleD20.abilityLog.hotTemp': 'abilityText.log.hotTemp',
            'battleD20.abilityLog.maxHpBoost': 'abilityText.log.maxHpBoost',
            'battleLog.mastery.': 'battleD20.mastery.',
            'battleLog.rider.': 'battleD20.rider.',
            'battleLog.legendary.': 'battleD20.legendary.log.',
        },
        budgetKb: { packs: { battle: 2.9 } },
    },
    dmSections: ['classes', 'backgrounds'],
    contentKinds: ['classes', 'backgrounds'],
    contentTables: [
        {
            key: 'classes',
            model: 'GameClass',
            delegate: 'gameClass',
            kind: 'classes',
            order: 2,
            effectColumns: ['features', 'subclasses'],
        },
        {
            key: 'backgrounds',
            model: 'Background',
            delegate: 'background',
            kind: 'backgrounds',
            order: 5,
            effectColumns: ['choices'],
        },
    ],
    columnRefs: [
        { model: 'Background', column: 'originFeatId', table: 'feats' },
    ],
    vocab: {
        ruleNeeds: RULE_NEEDS,
        abilityLimits: [{ id: 'legendaryCost', needsActionTrigger: true }],
        attackFields: [{ id: 'cunningStrike', field: 'riders' }],
        logSecrets: [
            ...LOG_SECRETS,
            {
                id: 'moraleLog.check.detail',
                hide: ['morale', 'leadership', 'threshold'],
                whose: { named: 'name' },
            },
            own('moraleLog.check.skip', 'morale', 'threshold'),
            own('moraleLog.check.noSkip', 'morale', 'threshold'),
        ],
        combatStats: [
            {
                id: 'morale',
                hidden: true,
                neutral: 0,
                legacyPublic: ['moraleCap'],
            },
        ],
        rollKinds: [{ id: 'morale', after: 'heal' }],
        logFields: [{ id: 'morale', code: 'm', prefix: 'moraleLog.check.' }],
        actionTypes: [{ id: 'morale_skip', logged: true }],
        unitImportFields: [{ id: 'morale', type: 'int' }],
        skills: [
            { id: 'acrobatics', ability: 'dexterity' },
            { id: 'animalHandling', ability: 'wisdom' },
            { id: 'arcana', ability: 'intelligence' },
            { id: 'athletics', ability: 'strength' },
            { id: 'deception', ability: 'charisma' },
            { id: 'history', ability: 'intelligence' },
            { id: 'insight', ability: 'wisdom' },
            { id: 'intimidation', ability: 'charisma' },
            { id: 'investigation', ability: 'intelligence' },
            { id: 'medicine', ability: 'wisdom' },
            { id: 'nature', ability: 'intelligence' },
            { id: 'perception', ability: 'wisdom' },
            { id: 'performance', ability: 'charisma' },
            { id: 'persuasion', ability: 'charisma' },
            { id: 'religion', ability: 'intelligence' },
            { id: 'sleightOfHand', ability: 'dexterity' },
            { id: 'stealth', ability: 'dexterity' },
            { id: 'survival', ability: 'wisdom' },
        ],
        damageTypes: [
            {
                id: 'fire',
                label: 'gameTerms.damageTypes.fire',
            },
            {
                id: 'cold',
                label: 'gameTerms.damageTypes.cold',
            },
            {
                id: 'lightning',
                label: 'gameTerms.damageTypes.lightning',
            },
            {
                id: 'acid',
                label: 'gameTerms.damageTypes.acid',
            },
            {
                id: 'poison',
                label: 'gameTerms.damageTypes.poison',
            },
            {
                id: 'necrotic',
                label: 'gameTerms.damageTypes.necrotic',
            },
            {
                id: 'radiant',
                label: 'gameTerms.damageTypes.radiant',
            },
            {
                id: 'thunder',
                label: 'gameTerms.damageTypes.thunder',
            },
            {
                id: 'psychic',
                label: 'gameTerms.damageTypes.psychic',
            },
            {
                id: 'force',
                label: 'gameTerms.damageTypes.force',
            },
            {
                id: 'bludgeoning',
                family: 'physical',
                label: 'gameTerms.damageTypes.bludgeoning',
            },
            {
                id: 'piercing',
                family: 'physical',
                label: 'gameTerms.damageTypes.piercing',
            },
            {
                id: 'slashing',
                family: 'physical',
                label: 'gameTerms.damageTypes.slashing',
            },
            {
                id: 'bleed',
                label: 'gameTerms.damageTypes.bleed',
            },
        ],
        unitRatings: [
            { id: '0', value: 0 },
            { id: '1/8', value: 0.125 },
            { id: '1/4', value: 0.25 },
            { id: '1/2', value: 0.5 },
            ...WHOLE_CHALLENGE_RATINGS,
        ],
        featTypes: [
            { id: 'origin' },
            { id: 'general' },
            { id: 'fightingStyle' },
            { id: 'epicBoon' },
        ],
        compendiumKinds: [
            { id: 'condition', group: 'rules' },
            { id: 'spell', group: 'spells', ref: 'spells' },
            { id: 'class', group: 'characters', ref: 'classes' },
            { id: 'classFeature', group: 'characters' },
            { id: 'subclass', group: 'characters' },
            { id: 'subclassFeature', group: 'characters' },
            { id: 'optionalfeature', group: 'characters' },
            { id: 'background', group: 'characters', ref: 'backgrounds' },
            { id: 'race', group: 'characters', ref: 'races' },
            { id: 'subrace', group: 'characters' },
            { id: 'feat', group: 'characters', ref: 'feats' },
            { id: 'reward', group: 'characters' },
            { id: 'skill', group: 'characters' },
            { id: 'language', group: 'characters' },
            { id: 'item', group: 'items', ref: 'artifacts' },
            { id: 'baseitem', group: 'items' },
            { id: 'itemProperty', group: 'items' },
            { id: 'itemType', group: 'items' },
            { id: 'monster', group: 'bestiary', ref: 'units' },
            { id: 'table', group: 'bestiary' },
            { id: 'book', group: 'dm' },
            { id: 'bookData', group: 'dm' },
            { id: 'adventure', group: 'dm' },
            { id: 'adventureData', group: 'dm' },
            { id: 'spellSchool', ref: 'spell-groups' },
        ],
    },
    characteristicsColumns: [
        'strength',
        'dexterity',
        'constitution',
        'intelligence',
        'wisdom',
        'charisma',
        'armorClass',
        'initiative',
        'speed',
    ],
    // the own start value of the courage scale, stored where the morale module kept it
    legacyColumns: [
        { column: 'morale', sqlType: 'int', path: ['ext', 'morale', 'value'] },
    ],
} as const satisfies SystemMeta;
