import {
    apply,
    castNum,
    num,
    type Of,
    options,
} from './ability-effect-row-kit';

import { castLabel, seg, type Segment } from '@/lib/utils/battle/kit';
import {
    BREATH_KINDS,
    CREATURE_TRAITS,
    GROUP_PASSIONS,
    PASSION_KINDS,
    type PassionKind,
    PSYCHOLOGY_KINDS,
    TRAIT_ATTACKS,
    TRAIT_SIZES,
} from '@/systems/wfrp/rules/trait-kinds';

export const armour = {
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

export const ward = {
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

export const size = {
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

export const psychology = {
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

export const passion = {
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

export const attack = {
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

export const creature = {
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

export const regenerate = {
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
