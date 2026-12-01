import type { SpellRow } from '../lib/types';
import { repeatSaveOnDamage } from './grants';

import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

type Override = Pick<SpellRow, 'spellEffects'> &
    Partial<Pick<SpellRow, 'dice' | 'dieSides'>>;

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

const grapple = cond('grappled', 99, { escape: true });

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

const swallowed = (...dots: [string, string][]): SpellEffect[] => [
    grapple,
    cond('blinded', 1),
    restrain,
    ...dots.map(([dice, type]) => dot(dice, type)),
];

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

const constrict = (...more: SpellEffect[]): Override => ({
    spellEffects: [strike('bludgeoning'), ...more],
});

const bite = (necrotic: string): Override => ({
    spellEffects: [
        strike('piercing'),
        extra(necrotic, 'necrotic'),
        {
            kind: 'heal',
            amount: { percentOf: 'eventDamage', value: 100 },
            target: 'self',
        },
    ],
});

/** Riders of monster actions the generic save-action converter cannot read from the text. */
export const MONSTER_ACTION_OVERRIDES: Record<string, Override> = {
    'srd-2024_adult-silver-dragon_cold-gale': coldGale,
    'srd-2024_ancient-silver-dragon_cold-gale': coldGale,
    'srd-2024_bronze-dragon-wyrmling_repulsion-breath': repulsion(30),
    'srd-2024_young-bronze-dragon_repulsion-breath': repulsion(30),
    'srd-2024_adult-bronze-dragon_repulsion-breath': repulsion(30),
    'srd-2024_ancient-bronze-dragon_repulsion-breath': repulsion(30),
    'srd-2024_air-elemental_whirlwind': {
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
            grappleDc(14),
            restrain,
            dot('2d8', 'bludgeoning'),
        ],
    },
    'srd-2024_behir_swallow': { spellEffects: swallowed(['6d6', 'acid']) },
    'srd-2024_purple-worm_swallow': {
        spellEffects: swallowed(['5d6', 'acid']),
    },
    'srd-2024_tarrasque_swallow': { spellEffects: swallowed(['16d6', 'acid']) },
    'srd-2024_remorhaz_swallow': {
        spellEffects: swallowed(['3d6', 'acid'], ['3d6', 'fire']),
    },
    'srd-2024_kraken_swallow': {
        spellEffects: [
            strike('piercing'),
            grapple,
            restrain,
            dot('7d6', 'acid'),
        ],
    },
    'srd-2024_gelatinous-cube_engulf': {
        spellEffects: [strike('acid'), grapple, restrain, dot('3d6', 'acid')],
    },
    'srd-2024_shambling-mound_engulf': {
        spellEffects: [
            grapple,
            cond('blinded', 1),
            restrain,
            dot('3d6', 'lightning'),
        ],
    },
    'srd-2024_horned-devil_infernal-tail': {
        spellEffects: [strike('necrotic'), dot('3d6', 'necrotic', false)],
    },
    'srd-2024_djinni_create-whirlwind': {
        spellEffects: [
            cond('restrained', 99, { saveEnds: 'strength' }),
            dot('6d6', 'thunder'),
        ],
    },
    'srd-2024_bugbear-stalker_quick-grapple': {
        spellEffects: [grappleDc(13)],
    },
    'srd-2024_behir_constrict': constrict(grappleDc(16), restrain),
    'srd-2024_couatl_constrict': constrict(grappleDc(13), restrain),
    'srd-2024_marilith_constrict': constrict(grappleDc(14), restrain),
    'srd-2024_salamander_constrict': constrict(
        extra('2d6', 'fire'),
        grappleDc(14),
        restrain
    ),
    'srd-2024_constrictor-snake_constrict': constrict(grappleDc(12)),
    'srd-2024_giant-constrictor-snake_constrict': constrict(grappleDc(14)),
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
