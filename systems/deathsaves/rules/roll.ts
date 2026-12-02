import {
    clearDeathSaves,
    deathSavesOf,
    FRESH_DEATH_SAVES,
    withDeathSaves,
} from './state';

import { CombatStatus } from '@/lib/constants/battle';
import { joinLines, textRef } from '@/lib/i18n/text-ref';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { isDying } from '@/lib/utils/battle/death-saves';
import { rollDie } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const FAILURES_TO_DIE = 3;

const SUCCESSES_TO_STABILIZE = 3;

const needsDeathSave = (p: BattleParticipant): boolean =>
    isDying(p) && !deathSavesOf(p)?.stable;

function withFailures(p: BattleParticipant, add: number): BattleParticipant {
    const current = deathSavesOf(p) ?? FRESH_DEATH_SAVES;

    const saves = current.stable ? FRESH_DEATH_SAVES : current;

    const failures = Math.min(FAILURES_TO_DIE, saves.failures + add);

    const counted = withDeathSaves(p, { ...saves, failures, stable: false });

    return {
        ...counted,
        combatStats:
            failures >= FAILURES_TO_DIE
                ? { ...p.combatStats, status: CombatStatus.DEAD }
                : p.combatStats,
    };
}

export function deathSaveDamage(
    p: BattleParticipant,
    crit: boolean
): BattleParticipant {
    return withFailures(p, crit ? 2 : 1);
}

export function rollDeathSave(
    p: BattleParticipant,
    rng: () => number
): { participant: BattleParticipant; message: LogLine } {
    const saves = deathSavesOf(p);

    if (!saves || saves.stable) return { participant: p, message: '' };

    const advantage = collectModifiers([p], p.basicInfo.id, {
        flag: 'deathSaveAdvantage',
    }).flags.length;

    if (!advantage) return resolveSave(p, saves, rollDie(20, rng));

    const first = rollDie(20, rng);

    const second = rollDie(20, rng);

    const out = resolveSave(p, saves, Math.max(first, second));

    return {
        ...out,
        message: joinLines(
            [
                textRef('battleLog.death.advantage', {
                    name: p.basicInfo.name,
                    first,
                    second,
                }),
                out.message,
            ],
            ' '
        ),
    };
}

function resolveSave(
    p: BattleParticipant,
    saves: NonNullable<ReturnType<typeof deathSavesOf>>,
    roll: number
): { participant: BattleParticipant; message: LogLine } {
    const name = p.basicInfo.name;

    if (roll === 20) {
        const woke = clearDeathSaves(p);

        return {
            participant: {
                ...woke,
                combatStats: {
                    ...woke.combatStats,
                    currentHp: 1,
                    status: CombatStatus.ACTIVE,
                },
            },
            message: textRef('battleLog.death.wake', { name }),
        };
    }

    if (roll >= 10) {
        const successes = saves.successes + 1;

        const stable = successes >= SUCCESSES_TO_STABILIZE;

        return {
            participant: withDeathSaves(
                p,
                stable
                    ? { ...FRESH_DEATH_SAVES, stable: true }
                    : { ...saves, successes }
            ),
            message: stable
                ? textRef('battleLog.death.stable', { name, roll })
                : textRef('battleLog.death.success', {
                      name,
                      roll,
                      count: successes,
                      max: SUCCESSES_TO_STABILIZE,
                  }),
        };
    }

    const failed = withFailures(p, roll === 1 ? 2 : 1);

    const dead = failed.combatStats.status === CombatStatus.DEAD;

    return {
        participant: failed,
        message: dead
            ? textRef('battleLog.death.dies', { name, roll })
            : textRef('battleLog.death.fail', {
                  name,
                  roll,
                  count: deathSavesOf(failed)?.failures ?? 0,
                  max: FAILURES_TO_DIE,
              }),
    };
}

export function rollDyingAt(
    order: BattleParticipant[],
    index: number,
    rules: Ruleset,
    rng: () => number
): { participants: BattleParticipant[]; messages: LogLine[] } | null {
    const p = order[index];

    if (!rules.deathSaves.enabled || !p || !needsDeathSave(p)) return null;

    const rolled = rollDeathSave(p, rng);

    return {
        participants: order.map((x, i) =>
            i === index ? rolled.participant : x
        ),
        messages: [rolled.message],
    };
}
