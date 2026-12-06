import type { SpellRow } from '../lib/types';
import { repeatSaveOnDamage } from './grants';

import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import type {
    SpellEffect,
    SpellResolution,
    SpellTargetFilter,
    ZoneTrigger,
} from '@/lib/utils/spells/model/schema';

type SaveExtras = Pick<
    Extract<SpellResolution, { kind: 'save' }>,
    'immunityAfterSave' | 'saveModeIf'
>;

/** `filter` and `resolution` are merged into the generated row, not replacing it. */
export type Override = Pick<SpellRow, 'spellEffects'> &
    Partial<Pick<SpellRow, 'dice' | 'dieSides' | 'targeting'>> & {
        filter?: SpellTargetFilter;
        resolution?: SaveExtras;
    };

const withFilter = (filter: SpellTargetFilter, o: Override): Override => ({
    ...o,
    filter: { ...o.filter, ...filter },
});

const sizedTo = (max: NonNullable<SpellTargetFilter['sizes']>['max']) =>
    ({ sizes: { max } }) satisfies SpellTargetFilter;

const grappledBy: SpellTargetFilter = { conditions: ['grappledByCaster'] };

const fearImmunity: SaveExtras = { immunityAfterSave: { hours: 24 } };

const ifSize = (
    max: Exclude<
        NonNullable<SpellTargetFilter['sizes']>['max'],
        'belowCaster'
    >,
    then: SpellEffect[]
): SpellEffect => ({
    kind: 'when',
    if: { type: 'targetSize', who: 'eventTarget', max },
    then: then as NonRandomEffect[],
});

const strike = (damageType: string): NonRandomEffect => ({
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType,
});

const cloudOfInsects = (): Override => ({
    spellEffects: [
        strike('poison'),
        {
            kind: 'flag',
            flag: 'saveDisadvantage',
            abilities: ['constitution'],
            vsTags: ['concentration'],
            duration: { rounds: 1 },
        },
    ],
});

const extra = (amount: string, damageType: string): SpellEffect => ({
    kind: 'dealDamage',
    amount,
    damageType,
});

const cond = (
    condition: string,
    n = 99,
    more: {
        saveEnds?: 'strength' | 'wisdom' | 'constitution';
        escape?: true | number;
    } = {}
): SpellEffect => ({
    kind: 'applyCondition',
    condition,
    duration: { rounds: n },
    ...(more.saveEnds && { saveEnds: { ability: more.saveEnds } }),
    ...(more.escape && { escapeDc: more.escape }),
});

const grappleDc = (dc: number): SpellEffect =>
    cond('grappled', 99, { escape: dc });

const restrain = cond('restrained', 1);

const dot = (
    damagePerRound: string,
    damageType: string,
    linked = true
): SpellEffect => ({
    kind: 'dot',
    damagePerRound,
    damageType,
    duration: { rounds: linked ? 99 : 10 },
    ...(linked && { linkedToCondition: true as const }),
});

const push = (feet: number): SpellEffect => ({
    kind: 'push',
    feet,
    from: 'caster',
});

const speed = (value: { percent: number } | { flat: number }): SpellEffect => ({
    kind: 'modifyStat',
    stat: 'speed',
    ...value,
    duration: { rounds: 1 },
});

const swallow = (
    max: 'large' | undefined,
    ...dots: [string, string][]
): Override =>
    withFilter(
        { ...grappledBy, ...(max && sizedTo(max)) },
        { spellEffects: swallowed(...dots) }
    );

const engulfed = (
    dotOf: [string, string],
    escape?: { ability: 'strength'; dc: number }
): SpellEffect => ({
    kind: 'leaveMap',
    mode: 'engulfed',
    duration: { rounds: 99 },
    ...(escape && { escape }),
    dot: { amount: dotOf[0], damageType: dotOf[1] },
});

const swallowed = (...dots: [string, string][]): SpellEffect[] =>
    dots.map((d) => engulfed(d));

const banish = (rounds: number): SpellEffect => ({
    kind: 'leaveMap',
    mode: 'banish',
    duration: { rounds },
});

const goldBanish: Override = {
    spellEffects: [strike('force'), banish(1), cond('incapacitated', 1)],
};

const coldGale: Override = { spellEffects: [strike('cold'), push(30)] };

const repulsion = (feet: number): Override => ({
    spellEffects: [push(feet), cond('prone')],
});

const freezingBurst: Override = {
    spellEffects: [strike('cold'), speed({ percent: -100 })],
};

const miasma: Override = {
    spellEffects: [
        strike('poison'),
        {
            kind: 'modifyStat',
            stat: 'armor',
            flat: -2,
            duration: { rounds: 1 },
        },
    ],
};

const scorchingSands: Override = {
    spellEffects: [strike('fire'), speed({ percent: -50 })],
};

const constrict = (
    max: Exclude<
        NonNullable<SpellTargetFilter['sizes']>['max'],
        'belowCaster'
    >,
    ...more: SpellEffect[]
): Override => ({
    filter: sizedTo(max),
    spellEffects: [strike('bludgeoning'), ...more],
});

const reduceMaxHp: SpellEffect = {
    kind: 'maxHpBoost',
    reduce: true,
    fromDamageDealt: true,
    amount: { percentOf: 'eventDamage', value: 100 },
};

const giggling = (die: string): Override => ({
    spellEffects: [
        strike('psychic'),
        ...(['attackBonus', 'checkBonus'] as const).map(
            (stat): SpellEffect => ({
                kind: 'modifyStat',
                stat,
                roll: `-${die}`,
                duration: { rounds: 2 },
            })
        ),
    ],
});

const bite = (necrotic: string): Override => ({
    filter: { conditions: ['grappledByCaster', 'incapacitated', 'restrained'] },
    spellEffects: [
        strike('piercing'),
        extra(necrotic, 'necrotic'),
        {
            kind: 'heal',
            amount: { percentOf: 'eventDamage', value: 100 },
            target: 'self',
        },
        reduceMaxHp,
    ],
});

const trample: Override = {
    filter: { conditions: ['prone'] },
    spellEffects: [strike('bludgeoning')],
};

const sleepBreath: Override = {
    spellEffects: [
        {
            kind: 'applyCondition',
            condition: 'incapacitated',
            duration: { rounds: 10 },
            saveEnds: {
                ability: 'constitution',
                tally: {
                    successes: 1,
                    failures: 1,
                    onFail: [{ condition: 'unconscious', rounds: 10 }],
                },
            },
        },
    ],
};

/** Riders of monster actions the generic save-action converter cannot read from the text. */
export const MONSTER_ACTION_OVERRIDES: Record<string, Override> = {
    'srd-2024_giant-ape_boulder-toss': {
        spellEffects: [strike('bludgeoning'), ifSize('large', [cond('prone')])],
    },
    'srd-2024_bulette_deadly-leap': {
        filter: sizedTo('large'),
        spellEffects: [strike('bludgeoning'), cond('prone')],
    },
    'srd-2024_ettercap_web-strand': {
        filter: sizedTo('large'),
        spellEffects: [cond('restrained')],
    },
    'srd-2024_glabrezu_pummel': {
        filter: grappledBy,
        spellEffects: [strike('bludgeoning')],
    },
    'srd-2024_otyugh_tentacle-slam': {
        filter: grappledBy,
        spellEffects: [strike('bludgeoning'), cond('stunned', 1)],
    },
    'srd-2024_elephant_trample': trample,
    'srd-2024_gorgon_trample': trample,
    'srd-2024_mammoth_trample': trample,
    'srd-2024_succubus_draining-kiss': {
        filter: { conditions: ['charmed'] },
        spellEffects: [strike('psychic'), reduceMaxHp],
    },
    'srd-2024_adult-copper-dragon_giggling-magic': giggling('1d6'),
    'srd-2024_ancient-copper-dragon_giggling-magic': giggling('1d8'),
    'srd-2024_wight_life-drain': {
        spellEffects: [strike('necrotic'), reduceMaxHp],
    },
    'srd-2024_aboleth_consume-memories': {
        filter: { conditions: ['charmed', 'grappledByCaster'] },
        spellEffects: [strike('psychic')],
    },
    'srd-2024_lich_disrupt-life': {
        filter: { excludeCreatureTypes: ['undead'] },
        spellEffects: [strike('necrotic')],
    },
    'srd-2024_ghost_horrific-visage': {
        filter: { excludeCreatureTypes: ['undead'], requiresLineOfSight: true },
        resolution: fearImmunity,
        spellEffects: [strike('psychic'), cond('frightened', 1)],
    },
    'srd-2024_mummy_dreadful-glare': {
        resolution: fearImmunity,
        spellEffects: [cond('frightened', 1)],
    },
    'srd-2024_nalfeshnee_horror-nimbus-recharge-5-6': {
        resolution: fearImmunity,
        spellEffects: [strike('psychic'), cond('frightened', 10)],
    },
    'srd-2024_gladiator_shield-bash': {
        spellEffects: [
            strike('bludgeoning'),
            ifSize('medium', [cond('prone')]),
        ],
    },
    'srd-2024_pseudodragon_sting': {
        spellEffects: [
            strike('poison'),
            cond('poisoned', 600),
            {
                kind: 'when',
                if: { type: 'saveResult', result: 'fail', byAtLeast: 5 },
                then: [
                    {
                        kind: 'applyCondition',
                        condition: 'unconscious',
                        duration: { rounds: 600 },
                        breakOnDamage: true,
                    },
                ],
            },
        ],
    },
    'srd-2024_brass-dragon-wyrmling_sleep-breath': sleepBreath,
    'srd-2024_young-brass-dragon_sleep-breath': sleepBreath,
    'srd-2024_adult-brass-dragon_sleep-breath': sleepBreath,
    'srd-2024_ancient-brass-dragon_sleep-breath': sleepBreath,
    'srd-2024_adult-silver-dragon_cold-gale': coldGale,
    'srd-2024_ancient-silver-dragon_cold-gale': coldGale,
    'srd-2024_bronze-dragon-wyrmling_repulsion-breath': repulsion(30),
    'srd-2024_young-bronze-dragon_repulsion-breath': repulsion(40),
    'srd-2024_adult-bronze-dragon_repulsion-breath': repulsion(60),
    'srd-2024_ancient-bronze-dragon_repulsion-breath': repulsion(60),
    'srd-2024_air-elemental_whirlwind': {
        filter: sizedTo('medium'),
        spellEffects: [strike('thunder'), push(20), cond('prone')],
    },
    'srd-2024_adult-white-dragon_freezing-burst': freezingBurst,
    'srd-2024_ancient-white-dragon_freezing-burst': freezingBurst,
    'srd-2024_adult-green-dragon_noxious-miasma': miasma,
    'srd-2024_ancient-green-dragon_noxious-miasma': miasma,
    'srd-2024_adult-brass-dragon_scorching-sands': scorchingSands,
    'srd-2024_ancient-brass-dragon_scorching-sands': scorchingSands,
    'srd-2024_steam-mephit_steam-breath': {
        spellEffects: [strike('fire'), speed({ flat: -10 })],
    },
    'srd-2024_chuul_paralyzing-tentacles': {
        filter: grappledBy,
        spellEffects: [
            cond('poisoned', 10, { saveEnds: 'constitution' }),
            cond('paralyzed', 10, { saveEnds: 'constitution' }),
        ],
    },
    'srd-2024_aboleth_dominate-mind': {
        spellEffects: [
            cond('charmed', 99, { saveEnds: 'wisdom' }),
            repeatSaveOnDamage(99),
        ],
    },
    'srd-2024_harpy_luring-song': {
        spellEffects: [
            cond('charmed', 99, { saveEnds: 'wisdom' }),
            cond('incapacitated', 99, { saveEnds: 'wisdom' }),
        ],
    },
    'srd-2024_swarm-of-ravens_cacophony': {
        spellEffects: [
            cond('deafened', 1),
            { kind: 'flag', flag: 'disadvantage', duration: { rounds: 1 } },
            {
                kind: 'flag',
                flag: 'checkDisadvantage',
                skills: 'all',
                duration: { rounds: 1 },
            },
        ],
    },
    'srd-2024_vrock_spores': {
        spellEffects: [
            cond('poisoned', 99, { saveEnds: 'constitution' }),
            dot('1d10', 'poison'),
        ],
    },
    'srd-2024_invisible-stalker_vortex': {
        spellEffects: [strike('thunder'), grappleDc(13), dot('2d6', 'thunder')],
    },
    'srd-2024_water-elemental_whelm': {
        spellEffects: [
            strike('bludgeoning'),
            ifSize('large', [
                engulfed(['2d8', 'bludgeoning'], {
                    ability: 'strength',
                    dc: 14,
                }),
            ]),
        ],
    },
    'srd-2024_behir_swallow': swallow('large', ['6d6', 'acid']),
    'srd-2024_purple-worm_swallow': swallow('large', ['5d6', 'acid']),
    'srd-2024_tarrasque_swallow': swallow('large', ['16d6', 'acid']),
    'srd-2024_remorhaz_swallow': swallow(
        'large',
        ['3d6', 'acid'],
        ['3d6', 'fire']
    ),
    'srd-2024_kraken_swallow': {
        filter: grappledBy,
        spellEffects: [
            strike('piercing'),
            ifSize('large', [engulfed(['7d6', 'acid'])]),
        ],
    },
    'srd-2024_gelatinous-cube_engulf': {
        filter: sizedTo('large'),
        spellEffects: [
            strike('acid'),
            engulfed(['3d6', 'acid'], { ability: 'strength', dc: 12 }),
        ],
    },
    'srd-2024_shambling-mound_engulf': {
        filter: sizedTo('medium'),
        spellEffects: [
            engulfed(['3d6', 'lightning'], { ability: 'strength', dc: 14 }),
        ],
    },
    'srd-2024_adult-gold-dragon_banish': goldBanish,
    'srd-2024_ancient-gold-dragon_banish': goldBanish,
    'srd-2024_chain-devil_conjure-infernal-chain': {
        spellEffects: [
            strike('fire'),
            restrain,
            ifSize('large', [
                { kind: 'push', feet: 30, from: 'caster', mode: 'toward' },
            ]),
        ],
    },
    'srd-2024_horned-devil_infernal-tail': {
        spellEffects: [strike('necrotic'), dot('3d6', 'necrotic', false)],
    },
    'srd-2024_djinni_create-whirlwind': {
        targeting: {
            kind: 'template',
            shape: 'circle',
            size: 20,
            side: 'enemy',
            maxTargets: 20,
            exact: true,
            range: 120,
            zone: {
                rounds: 10,
                side: 'enemies',
                move: { feet: 20, by: 'drift' },
                onEnter: {
                    save: { ability: 'strength' },
                    effects: [
                        cond('restrained', 99, { saveEnds: 'strength' }),
                        dot('6d6', 'thunder'),
                    ] as ZoneTrigger['effects'],
                },
            },
        },
        spellEffects: [
            cond('restrained', 99, { saveEnds: 'strength' }),
            dot('6d6', 'thunder'),
        ],
    },
    'srd-2024_bugbear-stalker_quick-grapple': {
        filter: sizedTo('medium'),
        spellEffects: [grappleDc(13)],
    },
    'srd-2024_behir_constrict': constrict('large', grappleDc(16), restrain),
    'srd-2024_couatl_constrict': constrict('medium', grappleDc(13), restrain),
    'srd-2024_marilith_constrict': constrict('medium', grappleDc(14), restrain),
    'srd-2024_salamander_constrict': constrict(
        'large',
        extra('2d6', 'fire'),
        grappleDc(14),
        restrain
    ),
    'srd-2024_constrictor-snake_constrict': constrict('medium', grappleDc(12)),
    'srd-2024_giant-constrictor-snake_constrict': constrict(
        'large',
        grappleDc(14)
    ),
    'srd-2024_erinyes_entangling-rope': {
        spellEffects: [strike('force'), cond('restrained', 99, { escape: 16 })],
    },
    'srd-2024_vampire_bite-bat-or-vampire-form-only': bite('3d8'),
    'srd-2024_vampire-spawn_bite': bite('3d6'),
    'srd-2024_incubus_nightmare-recharge-6': {
        dice: 4,
        dieSides: 8,
        spellEffects: [
            {
                kind: 'when',
                if: { type: 'hpAtMost', who: 'eventTarget', amount: 20 },
                then: [
                    {
                        kind: 'applyCondition',
                        condition: 'unconscious',
                        duration: { rounds: 600 },
                        breakOnDamage: true,
                        endsOn: ['allyHelp'],
                    },
                ],
                else: [strike('psychic')],
            },
        ],
    },
    'srd-2024_adult-black-dragon_cloud-of-insects': cloudOfInsects(),
    'srd-2024_ancient-black-dragon_cloud-of-insects': cloudOfInsects(),
};
