import {
    castLabel,
    seg,
    type Segment,
    type SystemEffectRowInput,
} from '@/lib/utils/battle/kit';
import {
    apply,
    castNum,
    num,
    type Of,
    options,
    QUALITY_LIST_CODEC,
} from '@/systems/wfrp/rules/abilities/row-kit';
import {
    ailment,
    armourWear,
    corruption,
    crit,
    onCritTaken,
} from '@/systems/wfrp/rules/abilities/rows-body';
import {
    armour,
    attack,
    creature,
    passion,
    psychology,
    regenerate,
    size,
    ward,
} from '@/systems/wfrp/rules/abilities/rows-creature';
import {
    advantageDrain,
    ignoreConditionMods,
    noFortune,
    reroll,
} from '@/systems/wfrp/rules/abilities/rows-mods';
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
} from '@/systems/wfrp/rules/abilities/rows-spell';
import { TALENT_ROWS } from '@/systems/wfrp/rules/abilities/rows-talent';
import { skillDef } from '@/systems/wfrp/rules/skills/catalog';
import { TALENT_KINDS } from '@/systems/wfrp/rules/traits/kinds';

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
