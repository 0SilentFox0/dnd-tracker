import type { Prisma } from '@prisma/client';

import '@/lib/utils/rules/systems/registry';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { splitColumnView } from '@/lib/utils/rules/systems/columns/column-view';
import {
    STORED_COLUMN,
    storedColumnUpdate,
} from '@/lib/utils/rules/systems/columns/stored-columns';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { HeroFormRules } from '@/lib/utils/rules/systems/types';

/** Slots of a hero without a stored table, as its form fills them */
export const fullHeroSlots: HeroFormRules['slots'] = (...args) =>
    ruleSystemOf(DEFAULT_RULES).heroBuild!.form.slots(...args);

type WithCharacteristics<T> = T & {
    characteristics?: Prisma.InputJsonObject;
};

export function d20RowData<T extends object>(
    data: T,
    prev?: unknown
): WithCharacteristics<T> {
    const system = ruleSystemOf(DEFAULT_RULES);

    const view = splitColumnView(
        data as Record<string, unknown>,
        system,
        prev
    ).characteristics;

    const { morale, ...rest } = data as { morale?: unknown };

    const stored =
        typeof morale === 'number'
            ? storedColumnUpdate(
                  { characteristics: view ?? prev },
                  STORED_COLUMN.morale,
                  morale
              )
            : undefined;

    const characteristics = stored?.characteristics ?? view;

    return (
        characteristics ? { ...rest, characteristics } : rest
    ) as WithCharacteristics<T>;
}
