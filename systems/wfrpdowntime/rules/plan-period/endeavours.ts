import { currentHp } from '@/lib/utils/characters/resources/hp';
import type { CoinAmount } from '@/systems/wfrp/rules/careers/status';
import { foldCharacteristics } from '@/systems/wfrp/rules/characteristics/fold';
import {
    effectiveStatus,
    statusText,
} from '@/systems/wfrp/rules/downtime/career-duty';
import { CANON_ENDEAVOURS_MAX } from '@/systems/wfrp/rules/downtime/constants';
import {
    endeavourMods,
    resolveEndeavour,
    validateEndeavour,
} from '@/systems/wfrp/rules/downtime/endeavours';
import { healWoundsOf } from '@/systems/wfrp/rules/downtime/mods';
import type {
    Outcome,
    PeriodHero,
    PeriodInput,
    Tallies,
} from '@/systems/wfrp/rules/downtime/plan-period/types';
import type { Endeavour } from '@/systems/wfrp/rules/downtime/types';
import { editionOf } from '@/systems/wfrp/rules/edition/read';

export function endeavoursOf(h: PeriodHero, canon: boolean): Endeavour[] {
    const d = h.characteristics.downtime;

    if (!canon) return d?.endeavour ? [d.endeavour] : [];

    return (d?.endeavours ?? (d?.endeavour ? [d.endeavour] : [])).slice(
        0,
        CANON_ENDEAVOURS_MAX
    );
}

export function sumCoins(outcomes: Outcome[]): CoinAmount | undefined {
    const coins = outcomes.flatMap((o) => o.summary?.coins ?? []);

    return coins.length
        ? {
              coin: coins[0].coin,
              amount: coins.reduce((n, c) => n + c.amount, 0),
          }
        : undefined;
}

export function runEndeavour(
    e: Endeavour,
    h: PeriodHero,
    input: PeriodInput,
    patientPresent: (id: string) => boolean,
    slot: number
): Outcome {
    if (e.kind === 'tend' && !patientPresent(e.params.patientId))
        return {
            summary: {
                kind: 'tend',
                patientId: e.params.patientId,
                skipped: 'patientAbsent',
            },
            result: {},
        };

    const edition = editionOf(input.rules);

    const canonIncome = edition.downtimeModel === 'canon5e';

    const earningSkill = canonIncome ? h.career?.earningSkill : undefined;

    const characteristics = foldCharacteristics(h.characteristics, input.rules);

    const mods = endeavourMods(
        h.talentAbilities,
        e,
        characteristics,
        earningSkill
    );

    if (validateEndeavour(e, characteristics, earningSkill, mods))
        return { summary: { kind: e.kind }, result: {} };

    const result = resolveEndeavour(e, {
        characteristics,
        status:
            canonIncome && h.career
                ? statusText(
                      effectiveStatus(h.status, h.career.state.standingLoss)
                  )
                : h.status,
        earningSkill,
        mods,
        rng: input.rng,
        // a DM preset roll applies to the first endeavour slot only
        presetRoll: slot === 0 ? input.presets?.[h.id]?.endeavour : undefined,
        edition,
    });

    return {
        summary: {
            kind: e.kind,
            ...(result.test ? { test: result.test } : {}),
            ...(result.coins ? { coins: result.coins } : {}),
            ...(result.training ? { discount: result.training.discount } : {}),
            ...(e.kind === 'tend' ? { patientId: e.params.patientId } : {}),
            ...(result.tendFumble
                ? { fumbleWounds: result.tendFumble.wounds }
                : {}),
            ...(mods?.sources.length ? { talents: mods.sources } : {}),
        },
        result,
    };
}

export function collectOutcomes(input: PeriodInput, canon: boolean): Tallies {
    const { heroes } = input;

    const byId = new Map(heroes.map((h) => [h.id, h]));

    const patientPresent = (id: string) => {
        const p = byId.get(id);

        return !!p && !p.resources.dead;
    };

    const outcomes = new Map<string, Outcome[]>();

    const tendBonus = new Map<string, { heal: number; days: number }>();

    const tendFumbles = new Map<string, number>();

    for (const h of heroes) {
        if (h.resources.dead || currentHp(h.resources, h.maxHp) === 0) continue;

        const list = endeavoursOf(h, canon).map((e, slot) =>
            runEndeavour(e, h, input, patientPresent, slot)
        );

        if (!list.length) continue;

        outcomes.set(h.id, list);

        for (const { result } of list) {
            const fumble = result.tendFumble;

            if (fumble)
                tendFumbles.set(
                    fumble.patientId,
                    (tendFumbles.get(fumble.patientId) ?? 0) + fumble.wounds
                );

            const tend = result.tend;

            if (!tend) continue;

            const prev = tendBonus.get(tend.patientId);

            if (canon && prev) continue;

            tendBonus.set(tend.patientId, {
                heal:
                    (prev?.heal ?? 0) +
                    tend.heal +
                    healWoundsOf(byId.get(tend.patientId)?.talentAbilities),
                days: (prev?.days ?? 0) + tend.days,
            });
        }
    }

    return { outcomes, tendBonus, tendFumbles };
}
