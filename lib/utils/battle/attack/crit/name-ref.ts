// a leaf: the rule book names critical effects without the battle engine behind them
import { dynamicTextRef } from '@/lib/i18n/translate/text-ref';
import type { CriticalEffect } from '@/types/battle/crits';
import type { TextRef } from '@/types/text';

export type CritTable = 'attack' | 'save';

export const critKey = (
    effect: Pick<CriticalEffect, 'id' | 'type'>,
    table: CritTable
) => `battleTerms.crits.${table}.${effect.type}.${effect.id}`;

export const critNameRef = (
    effect: Pick<CriticalEffect, 'id' | 'type'>,
    table: CritTable = 'attack'
): TextRef => dynamicTextRef(`${critKey(effect, table)}.name`);
