import { sbRangeFt } from './range-band';

import { AttackType } from '@/lib/constants/battle';
import { ArtifactSlot } from '@/lib/constants/content/artifacts';
import { type ExtractedAttack, type Ruleset } from '@/lib/utils/battle/kit';
import type { EquippedArtifactRow } from '@/lib/utils/systems-kit/battle';
import { isWeaponSlot } from '@/lib/utils/systems-kit/items';
import { bonus } from '@/systems/wfrp/rules/characteristics/derive';
import { foldCharacteristics } from '@/systems/wfrp/rules/characteristics/fold';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { footGroupOf } from '@/systems/wfrp/rules/edition/group-use';
import { readStats } from '@/systems/wfrp/rules/equipment/guard';
import type { QualityRef } from '@/systems/wfrp/rules/equipment/qualities';
import {
    canonEngageCells,
    type WeaponProfile,
    weaponProfile,
} from '@/systems/wfrp/rules/equipment/weapon-profile';
import {
    ATTACK_SLOT,
    type WfrpAttackSlot as WfrpSlot,
    type WfrpHand,
} from '@/systems/wfrp/rules/slots';
import type { BreathKind } from '@/systems/wfrp/rules/traits/kinds';

const valueOf = (list: { key: string; value?: number }[], key: string) =>
    list.find((q) => q.key === key)?.value;

// Targets hit per cell of blast radius
const BLAST_TARGETS_PER_RADIUS_CELL = 4;

const GUNPOWDER_GROUPS = ['blackpowder', 'engineering', 'explosives'];

const YARDS_PER_CELL = 2;

const EXTREME_RANGE_FACTOR = 3;

/** Blackpowder, Engineering and Explosives weapons all have Blackpowder and Damaging (p303) */
function withGunpowder(
    group: string | undefined,
    qualities: QualityRef[]
): QualityRef[] {
    if (!group || !GUNPOWDER_GROUPS.includes(group)) return qualities;

    return (['blackpowder', 'damaging'] as const).reduce(
        (list, key) =>
            list.some((q) => q.key === key) ? list : [...list, { key }],
        qualities
    );
}

const UNARMED_STATS = {
    type: 'weapon',
    group: 'brawling',
    reach: 'personal',
    damage: { addSb: true, flat: 0 },
    qualities: [],
    flaws: [{ key: 'undamaging' }],
    twoHanded: false,
    weight: 0,
    price: 0,
};

export const UNARMED_ID = 'unarmed';

/** Without a melee weapon a canon fighter strikes Unarmed (p301) */
function unarmedAttack(name: string): ExtractedAttack[] {
    const profile = weaponProfile(UNARMED_STATS);

    return profile
        ? [
              wfrpAttackFromProfile(UNARMED_ID, name, profile, {
                  hand: 'main',
                  reach: 'personal',
                  canon: true,
              }),
          ]
        : [];
}

export function extractWfrpAttacks({
    rows,
    rules,
    characteristics,
}: {
    rows: EquippedArtifactRow[];
    rules?: Ruleset;
    characteristics?: unknown;
}): ExtractedAttack[] {
    const canon = rules ? editionOf(rules).gearModel === 'canon' : false;

    const seen = new Set<string>();

    const sb = characteristics
        ? bonus(
              foldCharacteristics(
                  readCharacteristics({ characteristics }),
                  rules
              ),
              's'
          )
        : undefined;

    const attacks = rows.flatMap(({ row, slot, carried }) => {
        if (carried || !(isWeaponSlot(slot) || slot === ArtifactSlot.SHIELD))
            return [];

        const profile = weaponProfile(row.systemStats);

        if (!profile) return [];

        const stats = canon ? readStats(row.systemStats) : null;

        const reach =
            stats?.type === 'weapon' && stats.range === undefined
                ? (stats.reach ?? 'average')
                : undefined;

        const id = seen.has(row.id) ? `${row.id}:${slot}` : row.id;

        seen.add(row.id);

        return [
            wfrpAttackFromProfile(id, row.name, profile, {
                hand: slot === ArtifactSlot.SHIELD ? 'off' : 'main',
                ...(reach && { reach }),
                ...(sb !== undefined && { sb }),
                ...(canon && {
                    canon: true as const,
                    ...(profile.twoHanded && { twoHanded: true as const }),
                }),
            }),
        ];
    });

    return rules && canon && !attacks.some((a) => a.type === AttackType.MELEE)
        ? [...attacks, ...unarmedAttack(rules.defaultAttacks.meleeName)]
        : attacks;
}

export function wfrpAttackFromProfile(
    id: string,
    name: string,
    profile: WeaponProfile,
    extra?: {
        magical?: true;
        free?: true;
        hand?: WfrpHand;
        reach?: NonNullable<WfrpSlot['reach']>;
        canon?: true;
        twoHanded?: true;
        /** Strength Bonus of the wielder, for `rangeSb` thrown weapons */
        sb?: number;
        breath?: BreathKind;
    }
): ExtractedAttack {
    const ranged = profile.range === 'ranged';

    const canon = extra?.canon === true;

    const qualities = canon
        ? withGunpowder(profile.group, profile.qualities)
        : profile.qualities;

    const group =
        canon && profile.group
            ? footGroupOf(profile.group, profile.twoHanded)
            : profile.group;

    const blast = valueOf(qualities, 'blast');

    const blastRadius =
        blast && canon ? Math.floor(blast / (2 * YARDS_PER_CELL)) : blast;

    const repeater = canon ? valueOf(profile.qualities, 'repeater') : undefined;

    const ammoCapacity = repeater ?? profile.ammoCapacity;

    const reload = valueOf(profile.flaws, 'reload');

    const rangeFt =
        canon && profile.rangeSb !== undefined && extra?.sb !== undefined
            ? sbRangeFt(extra.sb, profile.rangeSb)
            : profile.rangeFt;

    // Extreme band reaches 3x Range (p302): the reach check needs the far number
    const range =
        canon && rangeFt !== undefined
            ? `${rangeFt}/${rangeFt * EXTREME_RANGE_FACTOR} ft`
            : `${rangeFt} ft`;

    return {
        id,
        name,
        type: (ranged
            ? AttackType.RANGED
            : AttackType.MELEE) as ExtractedAttack['type'],
        attackBonus: 0,
        damageDice: '',
        damageBonus: profile.damageFlat,
        damageType: 'physical',
        ...(ranged && { range }),
        ...(blast &&
            blastRadius && {
                targetType: 'aoe' as const,
                maxTargets: blastRadius * BLAST_TARGETS_PER_RADIUS_CELL,
                blastRadius,
            }),
        system: ATTACK_SLOT.write({
            qualities,
            flaws: profile.flaws,
            ...(group && { group }),
            ...(!profile.addSb && { noSb: true }),
            ...(extra?.magical && { magical: true as const }),
            ...(extra?.free && { free: true as const }),
            ...(extra?.breath && { breath: extra.breath }),
            ...(extra?.hand && { hand: extra.hand }),
            ...(extra?.reach && { reach: extra.reach }),
            ...(extra?.twoHanded && { twoHanded: true as const }),
            ...(canon && profile.bladed && { bladed: true as const }),
        }),
        noLevelDice: true,
        ...(ammoCapacity !== undefined && {
            ammo: { capacity: ammoCapacity, ...(reload && { reload }) },
        }),
        ...(!ranged &&
            profile.cells && {
                reachCells: extra?.reach
                    ? canonEngageCells(extra.reach)
                    : profile.cells,
            }),
        ...(qualities.some((q) => q.key === 'pistol') && {
            ignoresEngagement: true as const,
        }),
    };
}
