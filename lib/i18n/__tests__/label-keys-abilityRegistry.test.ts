import { describe, expect, it } from 'vitest';

import { LOCALES, type Namespace } from '../config';
import { expectLabelKeys } from '../test/label-keys';

import { recipeOptionKey } from '@/components/abilities/recipes/RecipeForm';
import { loadMessages } from '@/lib/i18n/scopes/messages';
import { CONDITION_REGISTRY } from '@/lib/utils/abilities/registry/condition-fields';
import { EFFECT_REGISTRY } from '@/lib/utils/abilities/registry/effects';
import { TARGET_KEYS } from '@/lib/utils/abilities/registry/labels';
import { TRIGGER_REGISTRY } from '@/lib/utils/abilities/registry/triggers';
import {
    DAMAGE_FILTER_KINDS,
    STAT_KEYS,
} from '@/lib/utils/abilities/schema/kinds';
import { RECIPES, recipesOf } from '@/lib/utils/abilities/templates';
import { composition } from '@/lib/utils/rules/systems/catalog';
import {
    metaOf,
    RULE_SYSTEM_KEYS,
} from '@/lib/utils/rules/systems/meta';

const keys = <T extends object>(o: T) => Object.keys(o);

describe('ability registry labels have translations', () => {
    expectLabelKeys('abilityRegistry', 'stats', [...STAT_KEYS]);
    expectLabelKeys('abilityRegistry', 'targets', [...TARGET_KEYS]);
    expectLabelKeys('abilityRegistry', 'damageFilters', [
        ...DAMAGE_FILTER_KINDS,
    ]);

    for (const [prefix, registry] of [
        ['effects', EFFECT_REGISTRY],
        ['triggers', TRIGGER_REGISTRY],
        ['conditionTypes', CONDITION_REGISTRY],
    ] as const) {
        expectLabelKeys(
            'abilityRegistry',
            prefix,
            keys(registry).map((id) => `${id}.label`)
        );
    }

    expectLabelKeys(
        'abilityRegistry',
        '',
        RECIPES.flatMap((r) =>
            r.params.flatMap((p) =>
                (p.options ?? [])
                    .map((o) => recipeOptionKey(p, String(o)))
                    .filter((k): k is string => k !== null)
            )
        )
    );
});

describe.each(RULE_SYSTEM_KEYS)('recipe options in a %s campaign', (key) => {
    const c = composition({ key });

    const merged = [c.base, ...c.modules].flatMap((id) =>
        Object.entries(metaOf(id)?.i18n.merge ?? {})
            .filter(([, target]) => target === 'abilityRegistry')
            .map(([ns]) => ns as Namespace)
    );

    it.each(LOCALES)('%s: every option has a label', async (locale) => {
        const { abilityRegistry } = await loadMessages(locale, [
            'abilityRegistry',
            ...merged,
        ]);

        const raw = recipesOf(c)
            .flatMap((r) =>
                r.params.flatMap((p) =>
                    (p.options ?? []).map((o) => recipeOptionKey(p, o))
                )
            )
            .filter(
                (path) =>
                    path !== null &&
                    typeof path
                        .split('.')
                        .reduce<unknown>(
                            (node, part) =>
                                (node as Record<string, unknown> | undefined)?.[
                                    part
                                ],
                            abilityRegistry
                        ) !== 'string'
            );

        expect(raw).toEqual([]);
    });
});
