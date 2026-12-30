import { d20CritCatalog } from './crit/catalog';
import { proficiencyForLevel } from './proficiency/level';

import type { Ruleset } from '@/lib/utils/battle/kit';
import { critNameRef } from '@/lib/utils/systems-kit/crit-names';
import type { SectionBook } from '@/lib/utils/systems-kit/rules';
import { formatText } from '@/lib/utils/systems-kit/text';
import type { CritKind } from '@/types/battle/crits';

type Translator = Parameters<SectionBook>[0];

const DIE = 20;

const EXAMPLE_MODIFIER = 3;

/** The faces of a d20 from `from` to `to` in words */
function faces(t: Translator, from: number, to: number) {
    if (from >= to) return String(to);

    return to - from === 1
        ? t('ruleBookD20.faces.two', { from, to })
        : t('ruleBookD20.faces.range', { from, to });
}

export const criticalsBook: SectionBook = (t, _values, rules) => {
    const { critOn, fumbleOn, effects, doubleDice } = rules.criticals;

    const critText = [
        t('ruleBookD20.criticals.hits'),
        ...(effects ? [t('ruleBookD20.criticals.effect')] : []),
        ...(doubleDice ? [t('ruleBookD20.criticals.doubleDice')] : []),
        ...(effects || doubleDice ? [] : [t('ruleBookD20.criticals.plain')]),
    ].join(' ');

    const fumbleText = [
        t('ruleBookD20.criticals.misses'),
        ...(effects ? [t('ruleBookD20.criticals.failEffect')] : []),
    ].join(' ');

    const table = (kind: CritKind) =>
        t(`ruleBookD20.criticals.table.${kind}`, {
            list: d20CritCatalog(rules)
                .effects('attack', kind)
                .map((e) => formatText(t, critNameRef(e)))
                .join(', '),
        });

    return {
        title: t('ruleBookD20.criticals.title'),
        gist: t(
            `ruleBookD20.criticals.${fumbleOn > 0 ? 'gist' : 'gistNoFumble'}`
        ),
        when: t('ruleBookD20.criticals.when'),
        steps: [t('ruleBookD20.criticals.abilities')],
        results: [
            {
                label: t('ruleBookD20.criticals.rolled', {
                    faces: faces(t, critOn, DIE),
                }),
                text: critText,
            },
            ...(fumbleOn > 0
                ? [
                      {
                          label: t('ruleBookD20.criticals.rolled', {
                              faces: faces(t, 1, fumbleOn),
                          }),
                          text: fumbleText,
                      },
                  ]
                : []),
        ],
        ...(effects && {
            exact: [
                table('success'),
                ...(fumbleOn > 0 ? [table('fail')] : []),
            ],
        }),
    };
};

export const initiativeBook: SectionBook = (t, _values, rules) => ({
    title: t('ruleBookD20.initiative.title'),
    gist: t('ruleBookD20.initiative.gist'),
    when: t('ruleBookD20.initiative.when'),
    steps: [
        t(`ruleBookD20.initiative.${rules.initiative.mode}`),
        t('ruleBookD20.initiative.tie'),
    ],
});

export const formulasBook: SectionBook = (t, _values, rules) => {
    const { saveDcBase: base, proficiencyEvery: every } = rules.formulas;

    const prof = proficiencyForLevel(1, rules.formulas);

    return {
        title: t('ruleBookD20.formulas.title'),
        gist: t('ruleBookD20.formulas.gist'),
        when: t('ruleBookD20.formulas.when'),
        steps: [
            t('ruleBookD20.formulas.sum', { base }),
            t('ruleBookD20.formulas.proficiency', { prof, every }),
            t('ruleBookD20.formulas.beat'),
        ],
        example: t('ruleBookD20.formulas.example', {
            base,
            prof,
            mod: EXAMPLE_MODIFIER,
            total: base + prof + EXAMPLE_MODIFIER,
        }),
    };
};

export const savesBook: SectionBook = (t, _values, rules) =>
    rules.saves.proficiency
        ? {
              title: t('ruleBookD20.saves.title'),
              gist: t('ruleBookD20.saves.gist'),
              steps: [t('ruleBookD20.saves.proficiency')],
          }
        : null;

export const concentrationBook: SectionBook = (t, _values, rules) => {
    const { enabled, dcCap, rageBreaks } = rules.concentration;

    if (!enabled) return null;

    return {
        title: t('ruleBookD20.concentration.title'),
        gist: t('ruleBookD20.concentration.gist'),
        when: t('ruleBookD20.concentration.when'),
        steps: [
            t('ruleBookD20.concentration.roll'),
            dcCap === null
                ? t('ruleBookD20.concentration.dc')
                : t('ruleBookD20.concentration.dcCapped', { cap: dcCap }),
            t('ruleBookD20.concentration.down'),
            ...(rageBreaks ? [t('ruleBookD20.concentration.rage')] : []),
        ],
        results: (['success', 'fail'] as const).map((key) => ({
            label: t(`ruleBookD20.concentration.${key}.label`),
            text: t(`ruleBookD20.concentration.${key}.text`),
        })),
    };
};

const ACTIONS = [
    'dash',
    'disengage',
    'dodge',
    'help',
    'hide',
    'ready',
    'grapple',
    'standUp',
] as const;

export const actionsBook: SectionBook = (t, _values, rules) => {
    const { enabled, variant } = rules.actions;

    if (!enabled) return null;

    return {
        title: t('ruleBookD20.actions.title'),
        gist: t('ruleBookD20.actions.gist'),
        when: t('ruleBookD20.actions.when'),
        steps: [
            ...ACTIONS.map((key) => t(`ruleBookD20.actions.${key}`)),
            t(
                `ruleBookD20.actions.${variant === '2024' ? 'contestSave' : 'contestCheck'}`
            ),
        ],
    };
};

export const longRestLine = (
    t: Translator,
    dice: unknown,
    rules: Ruleset
): string | undefined => {
    if (!rules.outOfCombat.persistResources) return undefined;

    const slots = rules.magicLayers.payment === 'system';

    return [
        t(`ruleBookD20.rest.${slots ? 'longSlots' : 'long'}`),
        ...(rules.classes.enabled
            ? [t(`ruleBookD20.rest.hitDice.${String(dice)}`)]
            : []),
    ].join(' ');
};

export const autoXpLine = (
    t: Translator,
    on: unknown,
    rules: Ruleset
): string | undefined =>
    on === true && rules.outOfCombat.xp
        ? t('ruleBookD20.autoXp')
        : undefined;

export const attunementLine = (
    t: Translator,
    count: unknown,
    rules: Ruleset
): string | undefined =>
    rules.items.enabled
        ? t('ruleBookD20.attunement', { count: Number(count) })
        : undefined;
