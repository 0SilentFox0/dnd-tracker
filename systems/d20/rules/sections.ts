import { z } from 'zod';

import {
    actionsBook,
    attunementLine,
    autoXpLine,
    concentrationBook,
    criticalsBook,
    formulasBook,
    initiativeBook,
    longRestLine,
    savesBook,
} from './book';

import { type SectionsContribution } from '@/lib/utils/battle/kit';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { CUSTOM_CONDITION_KEY_RE } from '@/lib/utils/systems-kit/ability-schema';
import { sectionItems } from '@/lib/utils/systems-kit/rules';
import { CRITICALS_ORDER_MESSAGE, INITIATIVE_ORDER_MESSAGE } from '@/lib/utils/systems-kit/rules';
import { RulesMergeError, type RulesSection } from '@/lib/utils/systems-kit/rules';

const customKey = (c: unknown) => (isRecord(c) ? String(c.key) : undefined);

const mergeConditions: NonNullable<RulesSection['merge']> = (
    current,
    patch,
    whole
) => {
    const removed = new Set(
        Array.isArray(whole.removeCustomConditions)
            ? whole.removeCustomConditions.map(String)
            : []
    );

    const added = Array.isArray(patch.custom) ? patch.custom : undefined;

    const keptOf = (list: unknown) =>
        Array.isArray(list) ? (list as unknown[]) : [];

    if (added?.some((c) => removed.has(customKey(c) ?? '')))
        throw new RulesMergeError({
            code: 'custom',
            message: 'validation.rulesCustomConflict',
            path: ['removeCustomConditions'],
            input: whole.removeCustomConditions,
        });

    const next = { ...current, ...patch };

    if (added) {
        const incoming = new Set(added.map(customKey));

        next.custom = [
            ...keptOf(current.custom).filter(
                (c) => !incoming.has(customKey(c))
            ),
            ...added,
        ];
    }

    if (removed.size)
        next.custom = keptOf(next.custom).filter(
            (c) => !removed.has(customKey(c) ?? '')
        );

    return { next, touched: removed.size ? ['custom'] : undefined };
};

const withBookLine = (
    items: RulesSection['items'],
    key: string,
    bookLine: NonNullable<RulesSection['items'][string]['bookLine']>
): RulesSection['items'] => ({
    ...items,
    [key]: { ...items[key], bookLine },
});

export const D20_SECTIONS: SectionsContribution = {
    sections: {
        criticals: {
            owner: 'd20',
            group: 'combat',
            mechanic: true,
            book: criticalsBook,
            items: sectionItems('criticals'),
            refine: (v) =>
                typeof v.critOn !== 'number' ||
                typeof v.fumbleOn !== 'number' ||
                v.fumbleOn < v.critOn,
            refineMessage: CRITICALS_ORDER_MESSAGE,
        },
        formulas: {
            owner: 'd20',
            group: 'checks',
            mechanic: true,
            book: formulasBook,
            items: sectionItems('formulas'),
        },
        initiative: {
            owner: 'd20',
            group: 'combat',
            mechanic: true,
            book: initiativeBook,
            items: sectionItems('initiative'),
            refine: (v) =>
                typeof v.heroMin !== 'number' ||
                typeof v.heroMax !== 'number' ||
                v.heroMin <= v.heroMax,
            refineMessage: INITIATIVE_ORDER_MESSAGE,
        },
        saves: {
            owner: 'd20',
            group: 'checks',
            mechanic: true,
            book: savesBook,
            items: sectionItems('saves'),
        },
        concentration: {
            owner: 'd20',
            group: 'combat',
            mechanic: true,
            book: concentrationBook,
            items: sectionItems('concentration'),
        },
        conditions: {
            owner: 'd20',
            group: 'survival',
            mechanic: true,
            items: sectionItems('conditions'),
            patchExtras: {
                removeCustomConditions: z
                    .array(z.string().regex(CUSTOM_CONDITION_KEY_RE))
                    .min(1)
                    .max(50)
                    .optional(),
            },
            merge: mergeConditions,
        },
        actions: {
            owner: 'd20',
            group: 'combat',
            mechanic: true,
            book: actionsBook,
            items: sectionItems('actions', ['enabled', 'variant']),
        },
        classes: {
            owner: 'd20',
            group: 'heroes',
            mechanic: true,
            book: null,
            items: sectionItems('classes'),
        },
    },
    extend: {
        outOfCombat: withBookLine(
            Object.fromEntries(
                Object.entries(
                    sectionItems('outOfCombat', ['longRestHitDice'])
                ).map(([key, item]) => [
                    key,
                    {
                        ...item,
                        dependsOn: [{ path: 'outOfCombat.persistResources' }],
                    },
                ])
            ),
            'longRestHitDice',
            longRestLine
        ),
        encounters: withBookLine(
            sectionItems('encounters', ['edition', 'autoXp']),
            'autoXp',
            autoXpLine
        ),
        items: withBookLine(
            sectionItems('items', ['attunementLimit']),
            'attunementLimit',
            attunementLine
        ),
    },
};
