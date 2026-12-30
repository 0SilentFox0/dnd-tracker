import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import {
    loadUnitLibraryStats,
    type UnitLibraryRows,
    unitLibraryStats,
} from '@/lib/server/battles/balance/unit-library';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { systemServerOf } from '@/lib/server/systems/lookup';
import {
    buildPartyPower,
    computeFairScaling,
    heroMember,
    hitModelOf,
    type Power,
    unitMember,
} from '@/lib/utils/battle/balance';
import { paceOf } from '@/lib/utils/battle/balance/pace';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import type { Ruleset } from '@/lib/utils/rules';
import { withoutMechanics } from '@/lib/utils/rules/mechanics/without-mechanics';
import type { BattleParticipant } from '@/types/battle';

export type StartSlot =
    | {
          type: typeof ParticipantSourceType.CHARACTER;
          character: CharacterFromPrisma;
          side: ParticipantSide;
      }
    | {
          type: typeof ParticipantSourceType.UNIT;
          unit: { id: string };
          side: ParticipantSide;
      };

const isEnemyUnit = (s: StartSlot) =>
    s.type === ParticipantSourceType.UNIT && s.side === ParticipantSide.ENEMY;

/** The heroes as the difficulty counts them: without campaign mechanics and scales, which stay on those who fight */
async function heroesForPower(
    slots: StartSlot[],
    built: BattleParticipant[],
    campaignContext: CampaignSpellContext | undefined,
    rules: Ruleset
): Promise<BattleParticipant[]> {
    return Promise.all(
        built.map((p, i) => {
            const slot = slots[i];

            return slot.type === ParticipantSourceType.CHARACTER
                ? createBattleParticipantFromCharacter(
                      slot.character,
                      p.basicInfo.battleId,
                      slot.side,
                      undefined,
                      campaignContext,
                      { rules }
                  )
                : p;
        })
    );
}

function withUnitScales(
    slots: StartSlot[],
    built: BattleParticipant[],
    scales: ReturnType<typeof computeFairScaling>['units']
): BattleParticipant[] {
    return built.map((p, i) => {
        const slot = slots[i];

        const scale =
            isEnemyUnit(slot) && slot.type === ParticipantSourceType.UNIT
                ? scales[slot.unit.id]
                : undefined;

        if (!scale) return p;

        const maxHp = Math.max(
            1,
            Math.round(p.combatStats.maxHp * scale.hpMult)
        );

        return {
            ...p,
            combatStats: { ...p.combatStats, maxHp, currentHp: maxHp },
            battleData: {
                ...p.battleData,
                hpMultiplier: scale.hpMult,
                damageMultiplier: scale.dmgMult,
            },
        };
    });
}

/** Enemy units get HP and damage multipliers from the final roster; heroes and later summons stay as built. */
export async function scaleEnemiesForFairBattle(
    campaignId: string,
    slots: StartSlot[],
    built: BattleParticipant[],
    campaignContext: CampaignSpellContext | undefined,
    rules: Ruleset,
    /** Rows the caller has read already */
    libraryRows?: UnitLibraryRows
): Promise<BattleParticipant[]> {
    const { balance } = systemServerOf(rules);

    // a base without a balance formula fields its enemies as built
    if (!balance || !slots.some(isEnemyUnit)) return built;

    const model = hitModelOf(rules);

    const library = libraryRows
        ? await unitLibraryStats(libraryRows, rules)
        : await loadUnitLibraryStats(campaignId, rules);

    const byId = new Map(library.map((u) => [u.unitId, u]));

    const plain = withoutMechanics(rules);

    const heroContext = campaignContext && {
        ...campaignContext,
        rules: plain,
    };

    const counted =
        plain === rules
            ? built
            : await heroesForPower(slots, built, heroContext, plain);

    const members: Parameters<typeof buildPartyPower>[0] = [];

    const fixed: Power = { hp: 0, dpr: 0 };

    const roster = new Map<string, number>();

    const heroStats = (i: number, character: CharacterFromPrisma) =>
        balance.heroPower({
            built: counted[i],
            rules: plain,
            character: { race: character.race, row: character },
            campaignContext: heroContext,
        }).stats;

    slots.forEach((slot, i) => {
        if (isEnemyUnit(slot) && slot.type === ParticipantSourceType.UNIT) {
            roster.set(slot.unit.id, (roster.get(slot.unit.id) ?? 0) + 1);

            return;
        }

        if (slot.side !== ParticipantSide.ALLY) {
            if (slot.type === ParticipantSourceType.CHARACTER) {
                const { dpr, hp } = heroStats(i, slot.character);

                fixed.dpr += dpr;
                fixed.hp += hp;
            }

            return;
        }

        if (slot.type === ParticipantSourceType.CHARACTER) {
            members.push({
                stats: heroMember(heroStats(i, slot.character)),
                hero: true,
            });

            return;
        }

        const unit = byId.get(slot.unit.id);

        if (unit) members.push({ stats: unitMember(unit), hero: false });
    });

    const party = buildPartyPower(members, model, paceOf(rules));

    const scaling = computeFairScaling(
        party,
        [...roster].map(([unitId, quantity]) => ({ unitId, quantity })),
        library,
        library,
        fixed
    );

    if (scaling.verdict === 'empty') return built;

    return withUnitScales(slots, built, scaling.units);
}
