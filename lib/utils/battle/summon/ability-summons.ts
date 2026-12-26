import { textRef } from '@/lib/i18n/translate/text-ref';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    findParticipant,
    isActive,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
import type { SummonRequest } from '@/lib/utils/abilities/engine/core/types';
import { nearestStandable } from '@/lib/utils/battle/grid/occupancy';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant';
import {
    appendToInitiativeEnd,
    nextInstanceNumber,
} from '@/lib/utils/battle/summon/append-summoned-unit';
import {
    buildInlineSummon,
    lifeOf,
} from '@/lib/utils/battle/summon/inline-summon';
import {
    buildPhantom,
    dismissPhantoms,
} from '@/lib/utils/battle/summon/phantom-summon';
import { applyResolvedScaling } from '@/lib/utils/battle/summon/scaling';
import { applyStartCondition } from '@/lib/utils/battle/summon/start-condition';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import { pickOne } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import { scaleSummon } from '@/lib/utils/units/level-scaling';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { RaceRow } from '@/types/content/races';
import type { LogLine } from '@/types/text';

export interface SummonPool {
    units: Omit<UnitFromPrisma, 'createdAt'>[];
    races: Pick<
        RaceRow,
        'id' | 'campaignId' | 'name' | 'abilities' | 'passiveAbility'
    >[];
}

/** Who may be picked: units by id, or by the race name and the level */
export interface PoolRequest {
    unitIds: string[];
    groups: { group?: string; tier?: number }[];
    withRaces: boolean;
}

export interface SummonDeps {
    loadPool(campaignId: string, request: PoolRequest): Promise<SummonPool>;
}

function extraSummons(
    order: BattleParticipant[],
    owner: BattleParticipant,
    spellId: string | undefined
): number {
    if (!spellId) return 0;

    return findFlags(withSelf(order, owner), owner.basicInfo.id, 'extraSummons')
        .filter((f) => !f.spellIds || f.spellIds.includes(spellId))
        .reduce((n, f) => n + f.count, 0);
}

function banish(
    order: BattleParticipant[],
    summoned: BattleParticipant
): { participant: BattleParticipant; message?: LogLine } {
    const banishers = order.filter(
        (p) => isActive(p) && p.basicInfo.side !== summoned.basicInfo.side
    );

    const percent = Math.max(
        0,
        ...banishers.flatMap((p) =>
            findFlags(order, p.basicInfo.id, 'banishSummons').map(
                (f) => f.percent
            )
        )
    );

    if (percent === 0) return { participant: summoned };

    const currentHp = Math.max(
        1,
        Math.ceil((summoned.combatStats.currentHp * (100 - percent)) / 100)
    );

    return {
        participant: {
            ...summoned,
            combatStats: { ...summoned.combatStats, currentHp },
        },
        message: textRef('battleLog.summon.banish', {
            name: summoned.basicInfo.name,
            percent,
            hp: currentHp,
            max: summoned.combatStats.maxHp,
        }),
    };
}

const poolRequestOf = (requests: SummonRequest[]): PoolRequest => ({
    unitIds: [...new Set(requests.flatMap((r) => r.unitId || []))],
    groups: requests
        .filter((r) => !r.unitId)
        .map(({ group, tier }) => ({ group, tier })),
    withRaces: true,
});

interface SummonOpts {
    campaignId: string;
    battleId: string;
    rng: () => number;
    rules: Ruleset;
    deps: SummonDeps;
    map?: BattleMapConfig | null;
    round?: number;
}

interface Summoned {
    order: BattleParticipant[];
    messages: LogLine[];
}

export async function applyAbilitySummons(
    requests: SummonRequest[],
    order: BattleParticipant[],
    opts: SummonOpts
): Promise<Summoned> {
    if (requests.length === 0) return { order, messages: [] };

    const pooled = requests.filter((r) => !r.inline && !r.cloneOf);

    const pool = pooled.length
        ? await opts.deps.loadPool(opts.campaignId, poolRequestOf(pooled))
        : { units: [], races: [] };

    const messages: LogLine[] = [];

    let next = order;

    for (const req of requests) {
        const done = await applyRequest(req, next, pool, opts);

        next = done.order;
        messages.push(...done.messages);
    }

    return { order: next, messages };
}

async function applyRequest(
    req: SummonRequest,
    order: BattleParticipant[],
    pool: SummonPool,
    opts: SummonOpts
): Promise<Summoned> {
    const owner = findParticipant(order, req.ownerId);

    if (req.cloneOf) return summonPhantom(req, order, owner, opts);

    if (req.inline && owner)
        return summonInline({ ...req, inline: req.inline }, order, owner, opts);

    return summonFromPool(req, order, owner, pool, opts);
}

function summonPhantom(
    req: SummonRequest,
    order: BattleParticipant[],
    owner: BattleParticipant | undefined,
    { map, rules }: SummonOpts
): Summoned {
    const source = req.cloneOf && findParticipant(order, req.cloneOf);

    if (!owner || !source) return { order, messages: [] };

    const castId = req.castId ?? req.spellId ?? 'x';

    const dismissed = dismissPhantoms(order, req.ownerId, rules, castId);

    const { finalOrder, added } = appendToInitiativeEnd(
        dismissed.order,
        buildPhantom({ source, owner, order: dismissed.order, castId, map }),
        rules
    );

    return {
        order: finalOrder,
        messages: [
            ...dismissed.messages,
            textRef('battleLog.summon.appears', {
                names: added.basicInfo.name,
            }),
        ],
    };
}

async function summonInline(
    req: SummonRequest & { inline: NonNullable<SummonRequest['inline']> },
    order: BattleParticipant[],
    owner: BattleParticipant,
    opts: SummonOpts
): Promise<Summoned> {
    const names: string[] = [];

    let next = order;

    for (let i = 1; i <= req.count; i++) {
        const built = await buildInlineSummon({
            req,
            owner,
            order: next,
            number: i,
            opts,
        });

        const { finalOrder, added } = appendToInitiativeEnd(
            next,
            built,
            opts.rules
        );

        next = finalOrder;
        names.push(added.basicInfo.name);
    }

    return {
        order: next,
        messages: [
            textRef('battleLog.summon.appears', { names: names.join(', ') }),
        ],
    };
}

export const normalizedGroup = (name: string | null | undefined): string =>
    (name ?? '').trim().toLowerCase();

async function summonFromPool(
    req: SummonRequest,
    order: BattleParticipant[],
    owner: BattleParticipant | undefined,
    pool: SummonPool,
    opts: SummonOpts
): Promise<Summoned> {
    const racesById = Object.fromEntries(pool.races.map((r) => [r.id, r]));

    const candidates = req.unitId
        ? pool.units.filter((u) => u.id === req.unitId)
        : pool.units.filter(
              (u) =>
                  u.level === req.tier &&
                  normalizedGroup(racesById[u.raceId ?? '']?.name) ===
                      normalizedGroup(req.group)
          );

    if (!owner || candidates.length === 0)
        return {
            order,
            messages: [
                req.unitId
                    ? textRef('battleLog.summon.unitNotFound')
                    : textRef('battleLog.summon.noGroup', {
                          group: req.group ?? '',
                          tier: req.tier ?? '',
                      }),
            ],
        };

    const names: string[] = [];

    const count = req.count + extraSummons(order, owner, req.spellId);

    const banished: LogLine[] = [];

    let next = order;

    for (let i = 0; i < count; i++) {
        const unit = pickOne(candidates, opts.rng);

        const built = await createBattleParticipantFromUnit(
            unit as UnitFromPrisma,
            opts.battleId,
            owner.basicInfo.side,
            nextInstanceNumber(next, unit.id),
            racesById as Record<string, RaceRow>,
            opts.rules
        );

        const scaled = applyResolvedScaling(
            scaleSummon(built, unit.levelScaling, req.casterLevel),
            req.scaling ?? {}
        );

        const placed = placeBesideTarget(
            ownedBy(owner, scaled, req),
            next,
            req,
            opts.map
        );

        const weakened = banish(next, placed);

        if (weakened.message) banished.push(weakened.message);

        const { finalOrder, added } = appendToInitiativeEnd(
            next,
            startOf(weakened.participant, req, opts),
            opts.rules
        );

        next = finalOrder;
        names.push(added.basicInfo.name);
    }

    return {
        order: next,
        messages: [
            textRef('battleLog.summon.summoned', { names: names.join(', ') }),
            ...banished,
        ],
    };
}

function ownedBy(
    owner: BattleParticipant,
    summoned: BattleParticipant,
    req: SummonRequest
): BattleParticipant {
    const bound =
        (req.spellId &&
            (req.expiresRound !== undefined || req.concentrationOf)) ||
        req.endsWithCaster;

    return {
        ...summoned,
        basicInfo: {
            ...summoned.basicInfo,
            controlledBy: owner.basicInfo.controlledBy,
        },
        battleData: {
            ...summoned.battleData,
            summonedBy: req.ownerId,
            ...(bound && { summonLife: lifeOf(req) }),
        },
    };
}

function placeBesideTarget(
    summoned: BattleParticipant,
    order: BattleParticipant[],
    { atTargetId }: SummonRequest,
    map: BattleMapConfig | null | undefined
): BattleParticipant {
    const beside = atTargetId
        ? findParticipant(order, atTargetId)?.battleData.position
        : undefined;

    const cell =
        map && beside ? nearestStandable(map, order, summoned, beside) : null;

    return cell
        ? {
              ...summoned,
              battleData: { ...summoned.battleData, position: cell },
          }
        : summoned;
}

const startOf = (
    summoned: BattleParticipant,
    { startCondition }: SummonRequest,
    { round, rules, rng }: SummonOpts
): BattleParticipant =>
    startCondition
        ? applyStartCondition(
              [summoned],
              summoned.basicInfo.id,
              startCondition,
              { round: round ?? 1, rules, rng }
          )[0]
        : summoned;
