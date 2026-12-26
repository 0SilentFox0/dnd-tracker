import type {
    InlineSummon,
    SummonRequest,
} from '@/lib/utils/abilities/engine/core/types';
import { upsertTimedEffect } from '@/lib/utils/abilities/engine/effects/timed-effects';
import { nearestStandable } from '@/lib/utils/battle/grid/occupancy';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant';
import { unitAttackType } from '@/lib/utils/battle/participant/sources/unit-attacks';
import {
    applyResolvedScaling,
    withMultiattack,
} from '@/lib/utils/battle/summon/scaling';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import { fromJson } from '@/lib/utils/common/records/json';
import type { Ruleset } from '@/lib/utils/rules';
import { withoutMechanics } from '@/lib/utils/rules/mechanics/without-mechanics';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { SummonLife } from '@/types/battle/participant-state';

const GRID_SIZE: Record<InlineSummon['size'], number> = {
    tiny: 1,
    small: 1,
    medium: 1,
    large: 2,
    huge: 3,
};

export function inlineUnitRow(
    inline: InlineSummon,
    id: string,
    campaignId: string
): UnitFromPrisma {
    const attacks = (inline.attacks ?? []).map((a) => ({
        ...a,
        type: unitAttackType(a),
    }));

    return fromJson<UnitFromPrisma>({
        id,
        campaignId,
        name: inline.name,
        raceId: null,
        level: 1,
        strength: 10,
        dexterity: 10,
        constitution: 10,
        intelligence: 10,
        wisdom: 10,
        charisma: 10,
        armorClass: inline.ac,
        initiative: 0,
        speed: inline.speed ?? 0,
        gridSize: GRID_SIZE[inline.size],
        maxHp: inline.hp ?? 1,
        proficiencyBonus: 2,
        attacks,
        knownSpells: [],
        avatar: null,
        createdAt: new Date(),
        immunities: [],
        morale: 0,
        maxTargets: 1,
        minTargets: 1,
        abilities: inline.abilities ?? [],
        levelScaling: null,
        cr: null,
        xp: null,
        multiattack: inline.multiattack ?? 1,
        legendaryActions: 0,
        legendaryResistances: 0,
        saveProficiencies: [],
        statblock: { movement: { walk: inline.speed ?? 0 }, size: inline.size },
        spellcasting: {},
        sourceId: null,
        sourceHash: null,
    });
}

export function lifeOf(
    req: Pick<
        SummonRequest,
        | 'spellId'
        | 'expiresRound'
        | 'concentrationOf'
        | 'endsWithCaster'
        | 'ownerId'
    >
): SummonLife {
    return {
        spellId: req.spellId ?? '',
        ...(req.endsWithCaster && { casterId: req.ownerId }),
        ...(req.expiresRound !== undefined && {
            expiresRound: req.expiresRound,
        }),
        ...(req.concentrationOf && { concentrationOf: req.concentrationOf }),
    };
}

interface BuildInput {
    req: SummonRequest & { inline: InlineSummon };
    owner: BattleParticipant;
    order: BattleParticipant[];
    number: number;
    opts: {
        campaignId: string;
        battleId: string;
        rules: Ruleset;
        map?: BattleMapConfig | null;
        round?: number;
    };
}

export async function buildInlineSummon({
    req,
    owner,
    order,
    number,
    opts,
}: BuildInput): Promise<BattleParticipant> {
    const { inline } = req;

    const unitId = `inline:${req.castId ?? req.spellId ?? 'x'}`;

    const built = await createBattleParticipantFromUnit(
        inlineUnitRow(inline, unitId, opts.campaignId),
        opts.battleId,
        owner.basicInfo.side,
        number,
        {},
        // an object is not a creature
        inline.hp === null ? withoutMechanics(opts.rules) : opts.rules
    );

    const withAttacks =
        (inline.multiattack ?? 1) > 1 &&
        !built.battleData.resolvedAbilities.some((a) => a.id === 'multiattack')
            ? withMultiattack(built, inline.multiattack ?? 1)
            : built;

    const scaled = applyResolvedScaling(withAttacks, req.scaling ?? {});

    const base: BattleParticipant = {
        ...scaled,
        basicInfo: {
            ...scaled.basicInfo,
            id: `${unitId}:${number}`,
            name: req.count > 1 ? `${inline.name} ${number}` : inline.name,
            controlledBy: owner.basicInfo.controlledBy,
        },
        battleData: {
            ...scaled.battleData,
            summonedBy: owner.basicInfo.id,
            summonLife: lifeOf(req),
            ...(inline.hp === null && { object: lifeOf(req) }),
        },
    };

    const at =
        opts.map && req.atCell
            ? nearestStandable(opts.map, order, base, req.atCell)
            : null;

    const placed = at
        ? { ...base, battleData: { ...base.battleData, position: at } }
        : base;

    if (!inline.zone) return placed;

    return upsertTimedEffect(
        placed,
        {
            timedKey: `zone:${placed.basicInfo.id}`,
            name: inline.zone.spellName,
            type: 'buff',
            rounds: inline.zoneRounds ?? 99,
            stackable: false,
            source: {
                participantId: owner.basicInfo.id,
                name: owner.basicInfo.name,
                abilityName: inline.zone.spellName,
            },
            anchoredZone: inline.zone,
            ...(req.concentrationOf && {
                concentrationOf: req.concentrationOf,
            }),
        },
        opts.round ?? 1
    );
}
