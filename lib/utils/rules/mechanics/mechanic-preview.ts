import { previewEvent, previewParty } from './preview-party';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import {
    scaleAbilities,
    withScales,
} from '@/lib/utils/abilities/build/scales';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { withScale } from '@/lib/utils/abilities/engine/core/scales/state';
import { losesTurn } from '@/lib/utils/battle/turn/start/mechanic-turn';
import { rollDiceList } from '@/lib/utils/common/dice';
import { mulberry32 } from '@/lib/utils/common/rng';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { LogLine } from '@/types/text';

export interface MechanicPreview {
    fired: boolean;
    lines: LogLine[];
    outcome: { extraTurn: boolean; skipsTurn: boolean; strikesBack: boolean };
}

/** Shares of runs, 0..1 */
export interface MechanicOdds {
    fired: number;
    extraTurn: number;
    skipsTurn: number;
    strikesBack: number;
}

/** The number the made-up participants hold instead of the scale's start */
export interface PreviewScale {
    id: string;
    value: number;
}

/** One run of the mechanic by the real engine on made-up participants */
export function previewMechanic(
    mechanic: CustomMechanic,
    rules: Ruleset,
    seed: number,
    scale?: PreviewScale
): MechanicPreview {
    const who = mechanic.appliesTo === 'units' ? 'units' : 'heroes';

    const abilities = mechanicAbilities(
        { customMechanics: { list: [{ ...mechanic, enabled: true }] } },
        who
    );

    const [ability] = abilities;

    // a passive is a standing bonus: there is no moment to play
    if (!ability || ability.trigger.event === 'passive')
        return {
            fired: false,
            lines: [],
            outcome: {
                extraTurn: false,
                skipsTurn: false,
                strikesBack: false,
            },
        };

    const event = previewEvent(ability.trigger, ability);

    const thresholds = scaleAbilities(rules, who);

    const party = previewParty(who, [...abilities, ...thresholds])
        .map((p) => {
            const scaled = withScales(p, {}, rules, who);

            return scale ? withScale(scaled, scale.id, scale.value) : scaled;
        })
        .map((p) =>
        // the fallen one of a lethal blow is its owner
        event.type === 'lethalDamage' && p.basicInfo.id === event.targetId
            ? {
                  ...p,
                  combatStats: {
                      ...p.combatStats,
                      currentHp: 0,
                      status: 'unconscious' as const,
                  },
              }
            : p
        );

    const rng = mulberry32(seed);

    // the engine only asks for the strike: the attack phase that makes it needs a real battle
    const strikers: string[] = [];

    const run = runAbilities(party, event, {
        round: 1,
        rng,
        rules,
        rollCheck: (check) => rollDiceList(check.dice, rng),
        onStrikeBack: (request) => strikers.push(request.ownerId),
        onFreeStrike: (request) => strikers.push(request.ownerId),
    });

    const strikeLines = party
        .filter((p) => strikers.includes(p.basicInfo.id))
        .map((p) =>
            textRef('rules.customMechanics.preview.strikeLine', {
                name: p.basicInfo.name,
            })
        );

    return {
        fired: run.fired.length > 0,
        lines: [...run.messages, ...strikeLines],
        outcome: {
            extraTurn: run.participants.some((p) => p.actionFlags.hasExtraTurn),
            skipsTurn: run.participants.some(losesTurn),
            strikesBack: strikers.length > 0,
        },
    };
}

/** How often the mechanic fires over `runs` seeded runs */
export function previewOdds(
    mechanic: CustomMechanic,
    rules: Ruleset,
    runs = 200,
    scale?: PreviewScale
): MechanicOdds {
    const count = { fired: 0, extraTurn: 0, skipsTurn: 0, strikesBack: 0 };

    for (let seed = 1; seed <= runs; seed++) {
        const { fired, outcome } = previewMechanic(mechanic, rules, seed, scale);

        count.fired += Number(fired);
        count.extraTurn += Number(outcome.extraTurn);
        count.skipsTurn += Number(outcome.skipsTurn);
        count.strikesBack += Number(outcome.strikesBack);
    }

    return {
        fired: count.fired / runs,
        extraTurn: count.extraTurn / runs,
        skipsTurn: count.skipsTurn / runs,
        strikesBack: count.strikesBack / runs,
    };
}
