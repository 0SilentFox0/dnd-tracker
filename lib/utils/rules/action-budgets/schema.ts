import { z } from 'zod';

import { MAIN_BUDGET } from './ids';

import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';
import type { ActionUse } from '@/lib/utils/battle/economy/types';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { isRecord } from '@/lib/utils/common/records/is-record';

export { MAIN_BUDGET };

export const MAX_BUDGETS = 4;

const MAX_LIMITS = 40;

const MAX_COSTS = 64;

const USE_RE =
    /^(attack|secondAttack|move|spell|ability|item|gear|control|action:[a-zA-Z]{1,40})$/;

/** Uses that can never be free: each would never run out */
export const PAID_USES: ReadonlySet<string> = new Set([
    'attack',
    'secondAttack',
    'spell',
]);

const UseSchema = z
    .string()
    .regex(USE_RE)
    .transform((v) => v as ActionUse);

const BudgetIdSchema = z.string().regex(/^[a-z][a-z0-9_]{0,23}$/);

const BudgetSchema = z
    .strictObject({
        id: BudgetIdSchema,
        /** Empty: the built-in word of the budget */
        name: z.string().trim().max(40),
        color: z
            .string()
            .refine(
                (c) => WORLD_SESSION_COLORS.includes(c),
                'rules.validation.scaleColor'
            ),
        perTurn: z.number().int().min(0).max(9),
    })
    .refine((b) => b.id !== MAIN_BUDGET || b.perTurn > 0, {
        message: 'rules.validation.invalidSection',
        path: ['perTurn'],
    });

const CostSchema = z.strictObject({
    budget: BudgetIdSchema,
    amount: z.number().int().min(0).max(9),
});

const paid = (use: string, amount: number) =>
    amount > 0 || !PAID_USES.has(use);

/** A second attack was once stored as free: it reads as 1 and keeps its budget */
const asStored = ([use, row]: [string, unknown]): [string, unknown] =>
    use === 'secondAttack' && isRecord(row) && row.amount === 0
        ? [use, { ...row, amount: 1 }]
        : [use, row];

const CostsSchema = boundedRecord(
    CostSchema,
    MAX_COSTS,
    z.string().regex(USE_RE),
    'rules.validation.invalidSection'
)
    .refine(
        (costs) =>
            Object.entries(costs).every(([use, c]) => paid(use, c.amount)),
        'rules.validation.invalidSection'
    )
    .transform((v) => v as Partial<Record<ActionUse, z.output<typeof CostSchema>>>);

const LimitSchema = z.strictObject({
    use: UseSchema,
    perTurn: z.number().int().min(1).max(9),
});

const unique = (ids: readonly string[]) => new Set(ids).size === ids.length;

export const ActionBudgetsShape = z.strictObject({
    mode: z.enum(['system', 'own']),
    budgets: z
        // no min: a list without `main` is refused by the section, not replaced by the default list
        .array(BudgetSchema)
        .max(MAX_BUDGETS)
        .refine(
            (list) => unique(list.map((b) => b.id)),
            'rules.validation.invalidSection'
        ),
    costs: CostsSchema,
    limits: z
        .array(LimitSchema)
        .max(MAX_LIMITS)
        .refine(
            (list) => unique(list.map((l) => l.use)),
            'rules.validation.invalidSection'
        ),
    recorded: z.enum(['keep', 'replace']),
    extraAttacks: z.enum(['each', 'once']),
});

export type ActionBudgetsRules = z.output<typeof ActionBudgetsShape>;

const hasMain = (budgets: ActionBudgetsRules['budgets']) =>
    budgets.some((b) => b.id === MAIN_BUDGET);

/** Without the main budget the section cannot be played: the whole of it reads as the system's */
export const actionBudgetsReadable = (
    section: Record<string, unknown>
): boolean =>
    section.budgets === undefined ||
    hasMain(section.budgets as ActionBudgetsRules['budgets']);

/** Drops the rows that name a budget the section does not have; the same object when none does */
export function withoutUnknownBudgets(
    section: Record<string, unknown>
): Record<string, unknown> {
    const { budgets, costs } = section as Partial<ActionBudgetsRules>;

    if (!budgets || !costs) return section;

    const ids = new Set(budgets.map((b) => b.id));

    const rows = Object.entries(costs);

    const known = rows.filter(([, c]) => c && ids.has(c.budget));

    return known.length === rows.length
        ? section
        : { ...section, costs: Object.fromEntries(known) };
}

const firstOfEach = <T>(list: T[], key: (item: T) => string): T[] =>
    list.filter((item, i) => list.findIndex((o) => key(o) === key(item)) === i);

const readEntries = <T>(schema: z.ZodType<T>, raw: unknown): T[] =>
    Array.isArray(raw)
        ? raw.flatMap((entry) => {
              const parsed = schema.safeParse(entry);

              return parsed.success ? [parsed.data] : [];
          })
        : [];

/** Stored lists are read entry by entry: one bad row does not lose the rest */
export const ACTION_BUDGET_READERS = {
    budgets: (raw: unknown) => {
        const kept = firstOfEach(readEntries(BudgetSchema, raw), (b) => b.id);

        return kept.slice(0, MAX_BUDGETS);
    },
    costs: (raw: unknown) =>
        isRecord(raw)
            ? Object.fromEntries(
                  Object.entries(raw)
                      .map(asStored)
                      .filter(([use, row]) => {
                          const cost = CostSchema.safeParse(row);

                          return (
                              USE_RE.test(use) &&
                              cost.success &&
                              paid(use, cost.data.amount)
                          );
                      })
                      .slice(0, MAX_COSTS)
              )
            : undefined,
    limits: (raw: unknown) =>
        firstOfEach(readEntries(LimitSchema, raw), (l) => l.use).slice(
            0,
            MAX_LIMITS
        ),
};
