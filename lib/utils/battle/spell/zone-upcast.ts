import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';

const DICE = /^(\d+)d(\d+)(.*)$/;

const bump = (amount: string, extra: number): string => {
    const m = DICE.exec(amount);

    return m ? `${Number(m[1]) + extra}d${m[2]}${m[3]}` : amount;
};

const scaleEffect = <E extends NonRandomEffect>(e: E, extra: number): E => {
    if (
        (e.kind === 'dealDamage' || e.kind === 'heal') &&
        typeof e.amount === 'string'
    )
        return { ...e, amount: bump(e.amount, extra) };

    if (e.kind === 'when')
        return {
            ...e,
            then: e.then.map((t) => scaleEffect(t, extra)),
            ...(e.else && { else: e.else.map((t) => scaleEffect(t, extra)) }),
        };

    return e;
};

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
