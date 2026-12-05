import { collectModifiers, removeEffects } from '@/lib/utils/battle/kit';
import type { WfrpReroll } from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';

type RerollOn = WfrpReroll['on'];

const MODE: Record<RerollOn, WfrpReroll['mode']> = {
    failedTest: 'reroll',
    critInflicted: 'keepBetter',
};

const matches = (effect: unknown, on: RerollOn): boolean => {
    const e = effect as Partial<WfrpReroll>;

    return e.kind === 'wfrpReroll' && e.on === on && e.mode === MODE[on];
};

/** A bearer of `wfrpReroll` gets one free reroll of a failed test, or a second crit-table roll (keep the better) */
export const freeRerollOf = (p: BattleParticipant, on: RerollOn): boolean =>
    collectModifiers([p], p.basicInfo.id, {
        systemKind: 'wfrpReroll',
    }).entries.some((e) => matches(e.effect, on));

/** Drops the one-shot grants that carry the reroll */
export const withoutFreeReroll = (
    p: BattleParticipant,
    on: RerollOn
): BattleParticipant =>
    removeEffects(
        p,
        (e) =>
            !!e.granted?.consumeOnUse &&
            e.granted.abilities.some((a) =>
                a.effects.some((x) => matches(x, on))
            )
    ).participant;
