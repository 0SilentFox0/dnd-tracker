import type { Effect } from '@/lib/utils/abilities/schema';

const DURATION_ONLY = new Set([
    'flag',
    'berserk',
    'charm',
    'applyCondition',
    'movementMode',
]);

const keep = (percent: number) => 1 - percent / 100;

/** Magnitude cut by `percent`, rounded, never below 1; the sign is kept. */
export const weakenValue = (value: number, percent: number): number =>
    value === 0
        ? 0
        : Math.sign(value) * Math.max(1, Math.round(Math.abs(value) * keep(percent)));

/** Dice damage lost to suppression: truncated, so small sums are not over-cut. */
export const weakenedDamageCut = (sum: number, percent: number): number =>
    Math.max(0, Math.trunc((sum * percent) / 100));

/** Heal amount or periodic tick after suppression: truncated like dice damage, but a positive amount keeps at least 1. */
export const weakenedAmount = (amount: number, percent: number): number =>
    amount <= 0 ? amount : Math.max(1, amount - weakenedDamageCut(amount, percent));

type Timed = { duration?: { rounds: unknown } };

function shortened<T extends Timed>(effect: T, percent: number): T {
    const rounds = effect.duration?.rounds;

    if (typeof rounds !== 'number') return effect;

    return {
        ...effect,
        duration: { rounds: Math.max(1, Math.round(rounds * keep(percent))) },
    };
}

/**
 * A suppressed caster's buff or debuff gets weaker: numeric strength and duration shrink by `percent`.
 * Effects without a number only lose duration. Healing and periodic ticks are cut where they are applied
 * (`weakenedAmount` on `EffectApplyInput.weaken`); direct damage is cut in `computeSpellPower`.
 */
export function weakenEffect(effect: Effect, percent: number): Effect {
    if (percent <= 0) return effect;

    if (effect.kind === 'modifyStat')
        return shortened(
            {
                ...effect,
                ...(typeof effect.flat === 'number' && {
                    flat: weakenValue(effect.flat, percent),
                }),
                ...(typeof effect.percent === 'number' && {
                    percent: weakenValue(effect.percent, percent),
                }),
            },
            percent
        );

    if (effect.kind === 'damageBonus')
        return shortened(
            {
                ...effect,
                ...(typeof effect.flat === 'number' && {
                    flat: weakenValue(effect.flat, percent),
                }),
                ...(typeof effect.percent === 'number' && {
                    percent: weakenValue(effect.percent, percent),
                }),
            },
            percent
        );

    if (effect.kind === 'guard')
        return shortened(
            { ...effect, percent: Math.max(1, weakenValue(effect.percent, percent)) },
            percent
        );

    if (DURATION_ONLY.has(effect.kind))
        return shortened(effect as Effect & Timed, percent);

    return effect;
}
