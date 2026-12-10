import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import type { ZoneEffect, ZoneTrigger } from '@/lib/utils/spells/model/schema';

const DICE = /^(\d+)d(\d+)(.*)$/;

const bump = (amount: string, extra: number): string => {
    const m = DICE.exec(amount);

    return m ? `${Number(m[1]) + extra}d${m[2]}${m[3]}` : amount;
};

const FORMULA_DICE = /(\d+)d(\d+)/;

const bumpFormula = (formula: string, extra: number): string =>
    formula.replace(
        FORMULA_DICE,
        (_, n: string, d: string) => `${Number(n) + extra}d${d}`
    );

const scaleLeaf = <E extends NonRandomEffect>(e: E, extra: number): E => {
    if (e.kind !== 'dealDamage' && e.kind !== 'heal') return e;

    if (typeof e.amount === 'string')
        return { ...e, amount: bump(e.amount, extra) };

    if (typeof e.amount === 'object' && 'formula' in e.amount)
        return {
            ...e,
            amount: { formula: bumpFormula(e.amount.formula, extra) },
        };

    return e;
};

const scaleEffect = (e: ZoneEffect, extra: number): ZoneEffect =>
    e.kind === 'when'
        ? {
              ...e,
              then: e.then.map((t) => scaleLeaf(t, extra)),
              ...(e.else && { else: e.else.map((t) => scaleLeaf(t, extra)) }),
          }
        : scaleLeaf(e, extra);

export function upcastTrigger<T extends ZoneTrigger>(
    trigger: T | undefined,
    steps: number
): T | undefined {
    if (!trigger?.upcastDice || steps <= 0) return trigger;

    const extra = trigger.upcastDice * steps;

    return {
        ...trigger,
        effects: trigger.effects.map((e) => scaleEffect(e, extra)),
    };
}
