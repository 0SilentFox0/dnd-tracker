import {
    apply,
    castNum,
    num,
    type Of,
    options,
    QUALITY_LIST_CODEC,
} from './ability-effect-row-kit';
import {
    ailment,
    armourWear,
    corruption,
    crit,
    onCritTaken,
} from './ability-effect-rows-body';
import {
    advantageDrain,
    ignoreConditionMods,
    noFortune,
    reroll,
} from './ability-effect-rows-mods';
import {
    attackGate,
    backfire,
    castVariant,
    channelGain,
    cleanse,
    denyAdvantage,
    fortune,
    invisible,
    martyr,
    slay,
    spellList,
    suffocate,
} from './ability-effect-rows-spell';
import { TALENT_ROWS } from './ability-effect-rows-talent';

import {
    castLabel,
    seg,
    type Segment,
    type SystemEffectRowInput,
} from '@/lib/utils/battle/kit';
import { skillDef } from '@/systems/wfrp/rules/skills/catalog';
import {
    BREATH_KINDS,
    CREATURE_TRAITS,
    GROUP_PASSIONS,
    PASSION_KINDS,
    type PassionKind,
    PSYCHOLOGY_KINDS,
    TALENT_KINDS,
    TRAIT_ATTACKS,
    TRAIT_SIZES,
} from '@/systems/wfrp/rules/trait-kinds';

const armour = {
    kind: 'wfrpArmour',
    row: {
        kind: 'wfrpArmour',
        static: true,
        pickable: false,
        fields: [
            castNum('head'),
            castNum('body'),
            castNum('arm'),
            castNum('leg'),
        ],
        describe: (e: Of<'wfrpArmour'>): Segment[] => [
            seg('summary.effects.wfrpArmour', {
                head: castLabel(e.head),
                arm: castLabel(e.arm),
                body: castLabel(e.body),
                leg: castLabel(e.leg),
            }),
        ],
        apply,
    },
    defaults: { head: 0, body: 0, arm: 0, leg: 0 },
} as const;

const ward = {
    kind: 'wfrpWard',
    row: {
        kind: 'wfrpWard',
        static: true,
        pickable: false,
        fields: [
            castNum('value'),
            { name: 'vs.magical', input: 'toggle', optional: true },
            { name: 'vs.ranged', input: 'toggle', optional: true },
            { name: 'vs.fire', input: 'toggle', optional: true },
        ],
        describe: (e: Of<'wfrpWard'>): Segment[] => [
            seg('summary.effects.wfrpWard', {
                value: castLabel(e.value),
                vs: e.vs?.fire
                    ? 'fire'
                    : e.vs?.magical && e.vs.ranged
                      ? 'both'
                      : e.vs?.magical
                        ? 'magical'
                        : e.vs?.ranged
                          ? 'ranged'
                          : 'none',
            }),
        ],
        apply,
    },
    defaults: { value: 9 },
} as const;

const size = {
    kind: 'wfrpSize',
    row: {
        kind: 'wfrpSize',
        static: true,
        pickable: false,
        fields: [
            { name: 'size', input: 'select', options: options(TRAIT_SIZES) },
        ],
        describe: (e: Of<'wfrpSize'>): Segment[] => [
            seg('summary.effects.wfrpSize', {
                size: seg(`effects.wfrpSize.options.size.${e.size}`),
            }),
        ],
        apply,
    },
    defaults: { size: 'large' },
} as const;

const psychology = {
    kind: 'wfrpPsychology',
    row: {
        kind: 'wfrpPsychology',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'psychology',
                input: 'select',
                options: options(PSYCHOLOGY_KINDS),
            },
            castNum('value'),
            { name: 'ignoreImmunity', input: 'strings', optional: true },
        ],
        describe: (e: Of<'wfrpPsychology'>): Segment[] => [
            seg('summary.effects.wfrpPsychology', {
                psychology: seg(
                    `effects.wfrpPsychology.options.psychology.${e.psychology}`
                ),
                value: castLabel(e.value),
            }),
        ],
        apply,
    },
    defaults: { psychology: 'fear', value: 1 },
} as const;

const passion = {
    kind: 'wfrpPassion',
    row: {
        kind: 'wfrpPassion',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'passion',
                input: 'select',
                options: options(PASSION_KINDS),
            },
            {
                name: 'group',
                input: 'text',
                optional: true,
                visibleWhen: (v: Record<string, unknown>) =>
                    GROUP_PASSIONS.includes(v.passion as PassionKind),
            },
            {
                ...num('slAfterKill', true),
                visibleWhen: (v: Record<string, unknown>) =>
                    v.passion === 'hatred',
            },
            {
                name: 'fury',
                input: 'toggle',
                optional: true,
                visibleWhen: (v: Record<string, unknown>) =>
                    v.passion === 'frenzy',
            },
        ],
        describe: (e: Of<'wfrpPassion'>): Segment[] => [
            seg('summary.effects.wfrpPassion', {
                passion: seg(
                    `effects.wfrpPassion.options.passion.${e.passion}`
                ),
                group: e.group ?? '',
                hasGroup: e.group ? 'yes' : 'no',
                kill: e.slAfterKill ? 'yes' : 'no',
                fury: e.fury ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: { passion: 'frenzy' },
} as const;

const attack = {
    kind: 'wfrpAttack',
    row: {
        kind: 'wfrpAttack',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'attack',
                input: 'select',
                options: options(TRAIT_ATTACKS),
            },
            num('damage'),
            {
                ...num('rangeFt', true),
                visibleWhen: (v: Record<string, unknown>) =>
                    v.attack === 'breath' || v.attack === 'ranged',
            },
            { name: 'magical', input: 'toggle', optional: true },
            {
                name: 'breath',
                input: 'select',
                optional: true,
                options: options(BREATH_KINDS),
                visibleWhen: (v: Record<string, unknown>) =>
                    v.attack === 'breath',
            },
            { name: 'free', input: 'toggle', optional: true },
        ],
        describe: (e: Of<'wfrpAttack'>): Segment[] => [
            seg('summary.effects.wfrpAttack', {
                attack: seg(`effects.wfrpAttack.options.attack.${e.attack}`),
                damage: e.damage,
                magical: e.magical ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: { attack: 'bite', damage: 3 },
} as const;

const talent = {
    kind: 'wfrpTalent',
    row: {
        kind: 'wfrpTalent',
        static: true,
        pickable: false,
        fields: [
            { name: 'talent', input: 'select', options: options(TALENT_KINDS) },
        ],
        describe: (e: Of<'wfrpTalent'>): Segment[] => [
            seg('summary.effects.wfrpTalent', {
                talent: seg(`effects.wfrpTalent.options.talent.${e.talent}`),
            }),
        ],
        apply,
    },
    defaults: { talent: 'ambidextrous' },
} as const;

const creature = {
    kind: 'wfrpCreature',
    row: {
        kind: 'wfrpCreature',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'trait',
                input: 'select',
                options: options(CREATURE_TRAITS),
            },
            num('rating', true),
        ],
        describe: (e: Of<'wfrpCreature'>): Segment[] => [
            seg('summary.effects.wfrpCreature', {
                trait: seg(`effects.wfrpCreature.options.trait.${e.trait}`),
                rating: e.rating ?? 0,
                hasRating: e.rating ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: { trait: 'swarm' },
} as const;

const regenerate = {
    kind: 'wfrpRegenerate',
    row: {
        kind: 'wfrpRegenerate',
        static: true,
        pickable: false,
        fields: [],
        describe: (): Segment[] => [seg('summary.effects.wfrpRegenerate', {})],
        apply,
    },
    defaults: {},
} as const;

const castMod = {
    kind: 'wfrpCastMod',
    row: {
        kind: 'wfrpCastMod',
        static: true,
        fields: [
            {
                name: 'direction',
                input: 'select',
                options: options(['outgoing', 'incoming', 'dispel']),
            },
            castNum('sl'),
            {
                name: 'target',
                input: 'select',
                optional: true,
                options: options(['self', 'allAllies', 'allEnemies']),
            },
            castNum('rangeFt', true),
        ],
        describe: (e: Of<'wfrpCastMod'>): Segment[] => [
            seg('summary.effects.wfrpCastMod', {
                direction: e.direction,
                sl: castLabel(e.sl),
                hasRange: e.rangeFt ? 'yes' : 'no',
                range: e.rangeFt === undefined ? 0 : castLabel(e.rangeFt),
            }),
        ],
        apply,
    },
    defaults: { direction: 'outgoing', sl: 1 },
} as const;

const weaponQuality = {
    kind: 'wfrpWeaponQuality',
    row: {
        kind: 'wfrpWeaponQuality',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'appliesTo',
                input: 'select',
                options: options(['melee', 'ranged', 'all', 'unarmed']),
            },
            { name: 'damage', input: 'text', optional: true },
            {
                name: 'damageMode',
                input: 'select',
                optional: true,
                options: options(['add', 'set']),
            },
            {
                name: 'qualities',
                input: 'strings',
                optional: true,
                listCodec: QUALITY_LIST_CODEC,
            },
            castNum('castSl', true),
            { name: 'ignoreAp', input: 'toggle', optional: true },
            { name: 'magical', input: 'toggle', optional: true },
            { name: 'onHit', input: 'text', optional: true },
        ],
        describe: (e: Of<'wfrpWeaponQuality'>): Segment[] => [
            seg('summary.effects.wfrpWeaponQuality', {
                appliesTo: e.appliesTo,
                detail: [
                    ...(e.qualities ?? []).map((q) => q.key),
                    ...(e.damage !== undefined
                        ? [typeof e.damage === 'string' ? e.damage : castLabel(e.damage)]
                        : []),
                    ...(e.onHit?.remove ?? []).map((k) => `-${k}`),
                    ...(e.onHit?.block ?? []).map((k) => `!${k}`),
                ].join(', '),
                ignoreAp: e.ignoreAp ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: { appliesTo: 'all', ignoreAp: true },
} as const;

const skillSeg = (key: string): Segment => {
    const [base, spec] = key.split(':');

    const name = skillDef(base as string)
        ? seg(`options.wfrpSkills.${base}`)
        : seg('summary.text', { value: base as string });

    return spec ? seg('summary.effects.wfrpSkillSpec', { skill: name, spec }) : name;
};

const downtimeMod = {
    kind: 'wfrpDowntimeMod',
    row: {
        kind: 'wfrpDowntimeMod',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'endeavour',
                input: 'select',
                options: options(['earn', 'train', 'tend', 'any']),
            },
            { name: 'skill', input: 'text', optional: true },
            num('sl', true),
            { name: 'unitsSl', input: 'toggle', optional: true },
            num('coins', true),
            { name: 'altSkills', input: 'strings', optional: true },
            num('healWounds', true),
            num('coinsMult', true),
        ],
        describe: (e: Of<'wfrpDowntimeMod'>): Segment[] => [
            seg('summary.effects.wfrpDowntimeMod', {
                endeavour: e.endeavour,
                hasSl: e.sl ? 'yes' : 'no',
                sl: e.sl ?? 0,
                unitsSl: e.unitsSl ? 'yes' : 'no',
                hasCoins: e.coins ? 'yes' : 'no',
                coins: e.coins ?? 0,
                doubled: e.coinsMult ? 'yes' : 'no',
                hasHeal: e.healWounds ? 'yes' : 'no',
                heal: e.healWounds ?? 0,
                hasAlt: e.altSkills ? 'yes' : 'no',
                alt: {
                    join: ', ',
                    items: (e.altSkills ?? []).map(skillSeg),
                },
            }),
        ],
        apply,
    },
    defaults: { endeavour: 'earn', coins: 1 },
} as const;

export const WFRP_EFFECT_ROWS = [
    armour,
    ward,
    size,
    psychology,
    passion,
    attack,
    talent,
    creature,
    regenerate,
    ...TALENT_ROWS,
    castMod,
    fortune,
    cleanse,
    crit,
    corruption,
    ailment,
    armourWear,
    onCritTaken,
    noFortune,
    ignoreConditionMods,
    advantageDrain,
    reroll,
    weaponQuality,
    spellList,
    suffocate,
    channelGain,
    denyAdvantage,
    slay,
    backfire,
    castVariant,
    martyr,
    invisible,
    attackGate,
    downtimeMod,
] as const satisfies readonly SystemEffectRowInput[];
