import { syncGrantedAttacks } from '@/lib/utils/battle/participant/sources/granted-attacks';
import { keptMagicPools } from '@/lib/utils/battle/spell/pay/build';
import { clamp } from '@/lib/utils/common/clamp';
import { spellPoolKey } from '@/lib/utils/items/pools';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';
import type {
    BattleParticipant,
    BattleParticipantSpellcasting,
} from '@/types/battle';
import type { IngredientStock } from '@/types/battle/participant-state';

function mergeSlots(
    live: BattleParticipantSpellcasting['spellSlots'],
    fresh: BattleParticipantSpellcasting['spellSlots']
) {
    const out: BattleParticipantSpellcasting['spellSlots'] = {};

    for (const key of new Set([
        ...Object.keys(live ?? {}),
        ...Object.keys(fresh ?? {}),
    ])) {
        const max = fresh?.[key]?.max ?? 0;

        const old = live?.[key];

        if (max === 0 && !old) continue;

        const spent = old ? old.max - old.current : 0;

        const level = fresh?.[key]?.level;

        out[key] = {
            max,
            current: clamp(max - spent, 0, max),
            ...(level !== undefined && { level }),
        };
    }

    return out;
}

function mergeIngredientStock(
    live: IngredientStock | undefined,
    fresh: IngredientStock | undefined
) {
    if (!fresh) return {};

    const used = new Map(live?.items.map((i) => [i.id, i.used]));

    return {
        ingredientStock: {
            ...fresh,
            usedCp: Math.min(live?.usedCp ?? 0, fresh.purseCp),
            items: fresh.items.map((i) => ({
                ...i,
                used: Math.min(used.get(i.id) ?? 0, i.qty),
            })),
        },
    };
}

/** A footprint that grew while the token stands on the map would overlap neighbours or the edge, so it keeps the placed size. */
function refreshedGridSize(
    live: BattleParticipant,
    fresh: BattleParticipant
): number | undefined {
    const grew = (fresh.combatStats.gridSize ?? 1) > (live.combatStats.gridSize ?? 1);

    return live.battleData.position && grew
        ? live.combatStats.gridSize
        : fresh.combatStats.gridSize;
}

const wornKey = (p: BattleParticipant) =>
    (p.battleData.equippedArtifacts ?? [])
        .map((a) => `${a.slot}:${a.artifactId}`)
        .sort()
        .join();

const wornModuleFields = ({ battleData }: BattleParticipant) => {
    const worn = new Set<string>(
        moduleVocab('battleDataFields').flatMap((f) => (f.worn ? [f.id] : []))
    );

    return Object.fromEntries(
        Object.entries(battleData).filter(([key]) => worn.has(key))
    );
};

/** Armour class follows only a changed worn list; a shaped hero gets it back on the revert. */
function reequipped(
    live: BattleParticipant,
    fresh: BattleParticipant
): BattleParticipant {
    if (wornKey(live) === wornKey(fresh)) return live;

    const { armorClass } = fresh.combatStats;

    const { transform } = live.battleData;

    return {
        ...live,
        combatStats: {
            ...live.combatStats,
            ...(!transform && { armorClass }),
        },
        battleData: {
            ...live.battleData,
            equippedArtifacts: fresh.battleData.equippedArtifacts,
            ...wornModuleFields(fresh),
            ...(transform && {
                transform: {
                    ...transform,
                    saved: { ...transform.saved, armorClass },
                },
            }),
        },
    };
}

/** Takes only what the library edits (abilities, attacks, spells, slot maxima, grid size, speed, worn gear); HP, module state, effects, usage and flags stay live. */
export function refreshFromSource(
    live: BattleParticipant,
    fresh: BattleParticipant
): BattleParticipant {
    const worn = reequipped(live, fresh);

    const freshPools =
        fresh.battleData.pools &&
        Object.fromEntries(
            Object.entries(fresh.battleData.pools).map(([key, pool]) => {
                const liveLabel = live.battleData.pools?.[key]?.label;

                return [
                    key,
                    key === spellPoolKey(pool.label) && liveLabel
                        ? { ...pool, label: liveLabel }
                        : pool,
                ];
            })
        );

    const pools = keptMagicPools(live.battleData.pools, freshPools);

    const { layer } = fresh.spellcasting;

    const { layer: _replaced, ...liveCasting } = live.spellcasting;

    const slotless = layer && layer.pay !== 'system';

    return syncGrantedAttacks({
        ...worn,
        abilities: {
            ...live.abilities,
            creatureType: fresh.abilities.creatureType,
            size: fresh.abilities.size,
            cr: fresh.abilities.cr,
            ...(fresh.abilities.system && { system: fresh.abilities.system }),
        },
        combatStats: {
            ...worn.combatStats,
            gridSize: refreshedGridSize(live, fresh),
            speed: fresh.combatStats.speed,
        },
        battleData: {
            ...worn.battleData,
            resolvedAbilities: fresh.battleData.resolvedAbilities,
            attacks: fresh.battleData.attacks,
            pools,
            ...mergeIngredientStock(
                live.battleData.ingredientStock,
                fresh.battleData.ingredientStock
            ),
            senses: fresh.battleData.senses,
            movement: fresh.battleData.movement,
            languages: fresh.battleData.languages,
            telepathy: fresh.battleData.telepathy,
        },
        spellcasting: {
            ...liveCasting,
            knownSpells: fresh.spellcasting.knownSpells,
            grants: fresh.spellcasting.grants,
            slotSpells: fresh.spellcasting.slotSpells,
            spellSaveDC: fresh.spellcasting.spellSaveDC,
            spellAttackBonus: fresh.spellcasting.spellAttackBonus,
            spellcastingAbility: fresh.spellcasting.spellcastingAbility,
            spellSlots: slotless
                ? {}
                : mergeSlots(
                      live.spellcasting.spellSlots,
                      fresh.spellcasting.spellSlots
                  ),
            ...(layer && { layer }),
        },
    });
}
