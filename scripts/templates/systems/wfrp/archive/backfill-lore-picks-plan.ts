import '@/lib/utils/rules/systems/registry';
import { readSpellLists } from '@/lib/utils/characters/choices/read';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import {
    inPool,
    type PickFeats,
    spellPicksOf,
} from '@/systems/wfrp/rules/magic/spell-picks';

export interface HeroRow {
    id: string;
    campaignId: string;
    characteristics: unknown;
    knownSpells: unknown;
}

export interface CampaignSpell {
    id: string;
    lists: unknown;
}

export interface LorePicksPlan {
    id: string;
    action: 'write' | 'current';
    before: string[];
    after: string[];
}

/** Additive: a hero with an Arcane pick (Lore Casting, Dark Weave) gets every spell of its lists that the loader used to grant on the fly; nothing is removed */
export function planLorePicks(
    rows: readonly HeroRow[],
    featsOf: (campaignId: string) => PickFeats,
    spellsOf: (campaignId: string) => readonly CampaignSpell[]
): LorePicksPlan[] {
    return rows.map((r) => {
        const before = Array.isArray(r.knownSpells)
            ? r.knownSpells.map(String)
            : [];

        const picks = spellPicksOf(
            readCharacteristics({ characteristics: r.characteristics })
                .talents,
            featsOf(r.campaignId)
        ).filter((p) => p.xp === 'arcane');

        const granted = spellsOf(r.campaignId)
            .filter((s) => picks.some((p) => inPool(p, readSpellLists(s.lists))))
            .map((s) => s.id)
            .filter((id) => !before.includes(id));

        return {
            id: r.id,
            action: granted.length > 0 ? 'write' : 'current',
            before,
            after: [...before, ...granted],
        };
    });
}
