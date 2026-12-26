import { UNGROUPED_KEY } from '@/lib/constants/content/ungrouped';
import { groupBy } from '@/lib/utils/common/collections';
import type { Spell } from '@/types/content/spells';

type Groupable = Pick<Spell, 'name' | 'level'> & {
    spellGroup?: { name: string } | null;
};

export function groupSpellsByGroup<S extends Groupable = Spell>(spells: S[]): Map<string, S[]> {
    const grouped = groupBy(
        spells,
        (spell) => spell.spellGroup?.name || UNGROUPED_KEY
    );

    grouped.forEach((groupSpells) => {
        groupSpells.sort((a, b) => {
            if (a.level !== b.level) return a.level - b.level;

            return a.name.localeCompare(b.name);
        });
    });

    return grouped;
}

export function groupSpellsByGroupAndLevel<S extends Groupable = Spell>(
    spells: S[]
): Map<string, Map<number, S[]>> {
    const groupedSpellsMap = new Map<string, Map<number, S[]>>();

    for (const [groupName, groupSpells] of groupBy(
        spells,
        (spell) => spell.spellGroup?.name || UNGROUPED_KEY
    )) {
        groupedSpellsMap.set(
            groupName,
            groupBy(groupSpells, (spell) => spell.level)
        );
    }

    groupedSpellsMap.forEach((levelMap) => {
        levelMap.forEach((levelSpells) => {
            levelSpells.sort((a, b) => a.name.localeCompare(b.name));
        });
    });

    return groupedSpellsMap;
}

export function sortSpellLevels<S>(
    levels: [number, S[]][]
): [number, S[]][] {
    return [...levels].sort(([levelA], [levelB]) => levelA - levelB);
}

export function convertGroupedSpellsToArray<S>(
    groupedSpellsMap: Map<string, Map<number, S[]>>
): [string, [number, S[]][]][] {
    return Array.from(groupedSpellsMap.entries()).map(
        ([groupName, levelMap]) => {
            const sortedLevels = sortSpellLevels(
                Array.from(levelMap.entries())
            );

            return [groupName, sortedLevels] as [string, [number, S[]][]];
        }
    );
}

export function filterSelectedSpells<S extends { id: string } = Spell>(
    spells: S[],
    selectedSpellIds: string[]
): S[] {
    return spells.filter((spell) => selectedSpellIds.includes(spell.id));
}

export function calculateTotalSpellsInGroup(
    levels: [number, unknown[]][]
): number {
    return levels.reduce((sum, [, spells]) => sum + spells.length, 0);
}
