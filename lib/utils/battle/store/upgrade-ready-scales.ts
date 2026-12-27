import { economyOf } from '@/lib/utils/battle/economy/access';
import { clamp } from '@/lib/utils/common/clamp';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { Ruleset } from '@/lib/utils/rules';
import {
    takenOver,
    type Takeover,
} from '@/lib/utils/rules/scales/ready/takeover';
import { upgradeScaleNames } from '@/lib/utils/rules/scales/ready/upgrade-names';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import { extOf, withExtEntry } from '@/lib/utils/rules/systems/module-ext';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';

type BattleData = BattleParticipant['battleData'];

export const moduleEntry = (slot: SystemSlot | undefined, module: string) => {
    const entry = slot && extOf(slot.data)[module];

    return isRecord(entry) ? entry : undefined;
};

const withoutEntry = (slot: SystemSlot, module: string): SystemSlot => ({
    ...slot,
    data: withExtEntry(slot.data as Record<string, unknown>, module, undefined),
});

/** The number and bound the module kept become the participant's scale; its entry goes */
function takeState(
    data: BattleData,
    { module }: Takeover,
    scale: Scale,
    applies: boolean
): BattleData {
    const entry = moduleEntry(data.system, module);

    const cap = typeof entry?.cap === 'number' ? entry.cap : scale.max;

    let next =
        entry && data.system
            ? { ...data, system: withoutEntry(data.system, module) }
            : data;

    // a cap of 0 is how the module wrote "switched off"
    if (applies && cap > 0 && !next.scales?.[scale.id]) {
        const value = typeof entry?.value === 'number' ? entry.value : 0;

        next = {
            ...next,
            scales: {
                ...next.scales,
                [scale.id]: {
                    value: clamp(value, -cap, cap),
                    min: -cap,
                    max: cap,
                },
            },
        };
    }

    return next;
}

/** A check rolled and not applied yet takes effect now: its gate and its button are gone */
function applyRolled(
    p: BattleParticipant,
    result: Record<string, unknown>,
    { pendingCheck }: Takeover,
    scale: string,
    rules: Ruleset
): BattleParticipant {
    const extra =
        result[pendingCheck.extra] === true &&
        !p.battleData.extraTurnActive &&
        !p.battleData.airborne;

    const skip = result[pendingCheck.skip] === true;

    const halted = skip
        ? economyOf(rules).lose(
              {
                  ...p,
                  battleData: {
                      ...p.battleData,
                      forcedAction: { action: 'halt' as const },
                  },
              },
              ['main', 'minor', 'reaction'],
              { all: true }
          )
        : p;

    return {
        ...halted,
        actionFlags: {
            ...halted.actionFlags,
            ...(extra && { hasExtraTurn: true }),
        },
        battleData: {
            ...halted.battleData,
            ...(skip && { restrictedActions: undefined }),
            settledChecks: [
                ...(p.battleData.settledChecks ?? []),
                { scale, result: skip ? 'fail' : 'success' },
            ],
        },
    };
}

/**
 * A battle started while a module did what a ready scale does now: its participants keep the module's number as the
 * scale, their stored blocks are translated and a rolled check takes effect. Runs on read, before
 * `upgradeReadyMechanics` gives them the mechanics; idempotent. `rules` are the pinned ones.
 */
export function upgradeBattleScales<
    S extends { sceneState?: SystemSlot | undefined },
>(
    participant: BattleParticipant,
    scene: S,
    rules: Ruleset
): { participant: BattleParticipant; scene: S } {
    let p = participant;

    let at = scene;

    for (const takeover of takenOver()) {
        const scale = rules.scales.list.find((s) => s.ready === takeover.scale);

        if (!scale) continue;

        const who = p.basicInfo.sourceType === 'character' ? 'heroes' : 'units';

        const applies =
            scale.enabled &&
            !p.battleData.object &&
            (scale.appliesTo === 'all' || scale.appliesTo === who);

        const translated = upgradeScaleNames(
            p.battleData,
            takeover.names,
            scale.id
        );

        const battleData = takeState(translated, takeover, scale, applies);

        if (battleData !== p.battleData) p = { ...p, battleData };

        const pending = moduleEntry(at.sceneState, takeover.module)?.pending;

        if (
            !at.sceneState ||
            !isRecord(pending) ||
            pending.participantId !== p.basicInfo.id
        )
            continue;

        const result = pending[takeover.pendingCheck.result];

        if (isRecord(result)) p = applyRolled(p, result, takeover, scale.id, rules);

        at = {
            ...at,
            sceneState: withoutEntry(at.sceneState, takeover.module),
        };
    }

    return { participant: p, scene: at };
}
