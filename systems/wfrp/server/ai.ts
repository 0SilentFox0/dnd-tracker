import 'server-only';
import { prisma } from '@/lib/server/systems/kit';
import type { SystemAi } from '@/lib/server/systems/types';
import { value as characteristicValue } from '@/systems/wfrp/rules/characteristics/derive';
import {
    foldCharacteristics,
    heroWounds,
} from '@/systems/wfrp/rules/characteristics/fold';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    type Characteristics,
    readCharacteristics,
} from '@/systems/wfrp/rules/characteristics/keys';
import type { WfrpRulesRef } from '@/systems/wfrp/rules/extensions';
import { PARTICIPANT_SLOT } from '@/systems/wfrp/rules/slots';
import { wfrpServerExt } from '@/systems/wfrp/server/extensions';
import type { BattleParticipant } from '@/types/battle';

export type WfrpHeroView = {
    characteristics: Record<CharacteristicKey, number>;
    woundsMax: number;
    fate: number;
};

export const WFRP_SYSTEM_LINE =
    'Rule system: Grim d100 (percentile). Tests roll d100 against a characteristic; success levels (SL) measure the margin. Heroes have Wounds instead of hit points, Fate/Fortune points and careers with tiers; battles track Momentum. There is no AC and no ability scores.';

const characteristicValues = (
    c: Characteristics
): Record<CharacteristicKey, number> =>
    Object.fromEntries(
        CHARACTERISTIC_KEYS.map((k) => [k, characteristicValue(c, k)])
    ) as Record<CharacteristicKey, number>;

export function wfrpHeroView(
    row: { characteristics?: unknown },
    rules: WfrpRulesRef
): WfrpHeroView {
    const c = readCharacteristics(row);

    return {
        characteristics: characteristicValues(foldCharacteristics(c, rules)),
        woundsMax: heroWounds(c, rules).max,
        fate: c.fate,
    };
}

export function wfrpParticipantView(p: BattleParticipant) {
    const characteristics = PARTICIPANT_SLOT.read(
        p.abilities.system
    )?.characteristics;

    return {
        name: p.basicInfo.name,
        side: p.basicInfo.side,
        wounds: `${p.combatStats.currentHp}/${p.combatStats.maxHp}`,
        status: p.combatStats.status,
        ...(characteristics && {
            characteristics: characteristicValues(characteristics),
        }),
    };
}

const WFRP_PARTY_SELECT = {
    id: true,
    name: true,
    level: true,
    race: true,
    characteristics: true,
} as const;

type HeroRow = { characteristics?: unknown } & Record<string, unknown>;

const heroViews = async (
    campaignId: string,
    rows: readonly HeroRow[],
    rules: Parameters<typeof wfrpServerExt>[0]
) => {
    const parts = await Promise.all(
        (wfrpServerExt(rules).aiHeroParts ?? []).map((part) =>
            part(campaignId, rows)
        )
    );

    return rows.map(({ characteristics, ...rest }, i) => ({
        ...rest,
        ...wfrpHeroView({ characteristics }, rules),
        ...Object.assign({}, ...parts.map((part) => part[i])),
    }));
};

export const WFRP_AI: SystemAi = {
    promptLine: WFRP_SYSTEM_LINE,
    toolNotes: {
        get_party:
            'Grim d100 campaigns: race, career and tier, characteristics, Wounds and Fate instead of class and AC.',
        read_character:
            'Grim d100: characteristics, career, Wounds and Fate instead of ability scores and AC.',
        get_battle_state:
            'Grim d100 battles show Wounds and characteristics instead of HP/AC.',
    },
    heroSelect: WFRP_PARTY_SELECT,
    async party(campaignId, query, rules) {
        const rows = await prisma.character.findMany({
            ...query,
            select: WFRP_PARTY_SELECT,
        });

        return heroViews(campaignId, rows, rules);
    },
    promptMember: (m) => ({
        id: m.id,
        name: m.name,
        level: m.level,
        race: m.race,
        career: m.career,
        woundsMax: m.woundsMax,
    }),
    hero: async (campaignId, row, rules) =>
        (await heroViews(campaignId, [row], rules))[0],
    participantView: wfrpParticipantView,
    unitView: (u) => ({
        characteristics: characteristicValues(readCharacteristics(u)),
    }),
};
