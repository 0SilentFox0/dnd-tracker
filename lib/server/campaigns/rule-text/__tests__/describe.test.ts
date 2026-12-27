import { beforeAll, describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { LOCALES, NAMESPACES } from '@/lib/i18n/config';
import { loadMessages } from '@/lib/i18n/scopes/messages';
import { runtimeTranslator } from '@/lib/i18n/translate/runtime-translator';
import type { Translator } from '@/lib/i18n/translate/translator';
import {
    describeCondition,
    describeMechanic,
    describeScale,
} from '@/lib/server/campaigns/rule-text';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { MECHANIC_TEMPLATES } from '@/lib/utils/rules/mechanics/mechanic-templates';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { READY_SCALES } from '@/lib/utils/rules/scales/ready/catalog';
import {
    buildStarter,
    SCALE_STARTER_IDS,
} from '@/lib/utils/rules/scales/starters';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { RuleText } from '@/types/rules-share';

const courage = { ...READY_SCALES.courage.build(3), id: 'qzx' };

const starters = SCALE_STARTER_IDS.map((id, i) => ({
    ...buildStarter(id, (key) => `text ${key.length}`, new Set()),
    id: `qzx_${i}`,
}));

const rules = {
    ...DEFAULT_RULES,
    scales: { list: [courage, ...starters] },
} as unknown as Ruleset;

/** A message key, an unfilled placeholder or a scale id that reached the text */
const RAW =
    /abilityRegistry\.|ruleBook\.|summary\.|gameTerms\.|rules\.|qzx|[{}]|undefined/;

const clean = ({ title, lines, note }: RuleText) => {
    expect(title).not.toBe('');
    expect(lines.length).toBeGreaterThan(0);

    for (const line of [title, ...lines, note ?? ''])
        expect(line).not.toMatch(RAW);
};

describe.each(LOCALES)('rule texts in %s', (locale) => {
    let t: Translator;

    beforeAll(async () => {
        // the setup mocks `getTranslator`
        t = runtimeTranslator({
            locale,
            messages: await loadMessages(locale, NAMESPACES),
        });
    });

    it.each(Object.keys(READY_MECHANICS))(
        'describes the ready mechanic %s',
        (id) => {
            const built =
                READY_MECHANICS[id as keyof typeof READY_MECHANICS].build(
                    rules
                );

            clean(describeMechanic(t, built, rules));
        }
    );

    it.each(MECHANIC_TEMPLATES.filter((m) => m.id !== 'blank'))(
        'describes the template $id',
        (template) => {
            clean(describeMechanic(t, template.build('Name', rules), rules));
        }
    );

    it('describes the ready scale and the starters', () => {
        clean(describeScale(t, courage, rules));

        for (const scale of starters) clean(describeScale(t, scale, rules));
    });

    it('describes a condition with markers and effects', () => {
        const text = describeCondition(
            t,
            {
                key: 'custom:tired',
                name: 'Tired',
                description: 'Worn out.',
                markers: ['no_reaction'],
                abilityEffects: [
                    { kind: 'modifyStat', stat: 'attackBonus', flat: -2 },
                ],
            },
            rules
        );

        clean(text);
        expect(text.lines).toHaveLength(3);
    });
});

describe('rule texts: custom conditions', () => {
    const tired = {
        key: 'custom:tired',
        name: 'Deep fatigue',
        description: '',
        markers: [],
    };

    const own = {
        ...rules,
        conditions: { ...rules.conditions, custom: [tired] },
    };

    it.each([
        {
            trigger: { event: 'turnStart' as const },
            effects: [
                {
                    kind: 'applyCondition' as const,
                    condition: 'custom:tired' as const,
                    duration: { rounds: 1 },
                },
            ],
        },
        {
            trigger: { event: 'turnStart' as const },
            condition: {
                type: 'targetHasCondition' as const,
                condition: 'custom:tired',
            },
            effects: [{ kind: 'note' as const, text: 'x' }],
        },
    ])('names them instead of their keys', async (ability) => {
        const t = runtimeTranslator({
            locale: 'en',
            messages: await loadMessages('en', NAMESPACES),
        });

        const { lines } = describeMechanic(
            t,
            {
                id: 'm',
                name: 'M',
                enabled: true,
                appliesTo: 'all',
                ability: { id: 'm', name: 'M', ...ability },
            },
            own
        );

        expect(lines.join(' ')).toContain('Deep fatigue');
        expect(lines.join(' ')).not.toMatch(/tired|custom:/);
    });

    it('names them for a base without its own conditions', async () => {
        const t = runtimeTranslator({
            locale: 'en',
            messages: await loadMessages('en', NAMESPACES),
        });

        const { lines } = describeMechanic(
            t,
            {
                id: 'm',
                name: 'M',
                enabled: true,
                appliesTo: 'all',
                ability: {
                    id: 'm',
                    name: 'M',
                    trigger: { event: 'turnStart' },
                    effects: [
                        {
                            kind: 'applyCondition',
                            condition: 'custom:tired',
                            duration: { rounds: 1 },
                        },
                    ],
                },
            },
            { ...own, system: { key: 'wfrp' } } as Ruleset
        );

        expect(lines.join(' ')).toContain('Deep fatigue');
    });
});
