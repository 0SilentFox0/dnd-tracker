import { EFFECT_FIELDS, itemEffects } from '../item-effects';
import { description, unsupported } from '../shared';

import type { WeaponTrait } from '@/lib/constants/content/weapon-traits';
import {
    type Adapter,
    issue,
    stableJson,
} from '@/lib/server/systems/kit/compendium';
import { array, num, object, str } from '@/lib/utils/common/records/json-read';

const DAMAGE: Record<string, string> = {
    P: 'piercing',
    S: 'slashing',
    B: 'bludgeoning',
    A: 'acid',
    C: 'cold',
    F: 'fire',
    L: 'lightning',
    N: 'necrotic',
    O: 'force',
    R: 'radiant',
    T: 'thunder',
    Y: 'psychic',
    I: 'poison',
};

const PROPERTY_TRAITS: Record<string, WeaponTrait> = {
    A: 'ammunition',
    F: 'finesse',
    L: 'light',
    R: 'reach',
    T: 'thrown',
    '2H': 'twoHanded',
    V: 'versatile',
};

const codeOf = (v: unknown): string =>
    str(typeof v === 'string' ? v : object(v).uid).split('|')[0];

/** Traits, range, training kind and the "Heavy. Mastery: X" text the engine reads */
function weaponProperties(row: Record<string, unknown>) {
    const codes = array(row.property).map(codeOf);

    const traits = codes.flatMap((c) => PROPERTY_TRAITS[c] ?? []);

    const mastery = codeOf(array(row.mastery)[0]);

    const properties = [
        codes.includes('H') ? 'Heavy.' : '',
        mastery ? `Mastery: ${mastery}` : '',
    ]
        .filter(Boolean)
        .join(' ');

    const category = str(row.weaponCategory);

    return {
        ...(traits.length > 0 && { traits }),
        ...(typeof row.range === 'string' && { range: row.range }),
        ...((category === 'simple' || category === 'martial') && {
            weaponCategory: category,
        }),
        ...(properties && { properties }),
    };
}

const CONSUMABLE_TYPES = new Set(['P', 'SC', 'A', 'AF', 'EXP', 'FD']);

const CONSUMABLE_TYPE_NAME =
    /^(?:ingredient|potion|scroll|ammunition|food|drink)/i;

const UNIQUE_RARITIES = new Set(['artifact', 'unknown', 'unknown (magic)']);

const EFFECT_FIELD_SET: ReadonlySet<string> = new Set(EFFECT_FIELDS);

const OTHER_EFFECT_FIELDS =
    /^(?:bonus|modifySpeed$|attachedSpells$|charges$|recharge|grantsProficiency$|conditionImmune$|immune$|vulnerable$|ability$|crit)/;

type AdapterContext = Parameters<Adapter>[1];

const shieldAbilities = (flat: number | undefined, ctx: AdapterContext) =>
    flat === undefined
        ? []
        : [
              {
                  id: 'shield-ac',
                  name: ctx.t('derived.trait.itemBonuses'),
                  trigger: { event: 'passive' },
                  effects: [{ kind: 'modifyStat', stat: 'armor', flat }],
              },
          ];

/** What the adapter did not turn into fields, for the DM to read */
const itemNotes = (
    row: Parameters<Adapter>[0],
    ctx: AdapterContext,
    { hasWeapon, manual }: { hasWeapon: boolean; manual: string[] }
) =>
    [
        unsupported(
            row,
            [
                'type',
                'rarity',
                'dmg1',
                'dmg2',
                'dmgType',
                'ac',
                ...(hasWeapon
                    ? ['property', 'range', 'mastery', 'weaponCategory']
                    : []),
                'reqAttune',
                'miscTags',
                'wondrous',
                ...EFFECT_FIELDS,
                ...Object.keys(row).filter((f) => OTHER_EFFECT_FIELDS.test(f)),
            ],
            ctx
        ),
        ...manual.map((f) => `${f}: ${stableJson(row[f])}`),
    ]
        .filter(Boolean)
        .join('\n');

export const item: Adapter = (row, ctx) => {
    const type = str(row.type).split('|')[0];

    const slots: Record<string, string> = {
        M: 'weapon',
        R: 'range_weapon',
        S: 'shield',
        LA: 'armor',
        MA: 'armor',
        HA: 'armor',
        RG: 'ring',
    };

    const slot = slots[type] ?? 'item';

    const rarity = str(row.rarity);

    const rarities: Record<string, string> = {
        common: 'common',
        uncommon: 'uncommon',
        rare: 'rare',
        'very rare': 'epic',
        legendary: 'legendary',
    };

    const customType = array(ctx.root.itemType)
        .map(object)
        .find((t) => t.abbreviation === type);

    const consumable =
        array(row.miscTags).includes('CNS') ||
        CONSUMABLE_TYPES.has(type) ||
        CONSUMABLE_TYPE_NAME.test(str(customType?.name));

    const text = description(row, ctx);

    const hasWeapon = ['M', 'R'].includes(type) && typeof row.dmg1 === 'string';

    const effects = itemEffects(
        row,
        { consumable, potion: type === 'P', hasWeapon, text },
        ctx.t
    );

    const unique =
        !consumable &&
        ctx.inputKind !== 'baseitem' &&
        UNIQUE_RARITIES.has(rarity);

    const body: Record<string, unknown> = {
        name: row.name,
        description: text,
        slot,
        item: {
            unique,
            ...(consumable && { consumable: true }),
            ...(row.reqAttune !== undefined &&
                !consumable && { attunement: row.reqAttune !== false }),
        },
    };

    if (rarities[rarity]) body.rarity = rarities[rarity];

    if (hasWeapon)
        body.weapon = {
            damageDice: row.dmg1,
            damageType: DAMAGE[str(row.dmgType)] ?? str(row.dmgType),
            attackType: type === 'M' ? 'melee' : 'ranged',
            ...(typeof row.dmg2 === 'string' && { versatileDice: row.dmg2 }),
            ...weaponProperties(row),
            ...effects.weapon,
        };

    if (['LA', 'MA', 'HA'].includes(type) && num(row.ac) !== undefined)
        body.armor = {
            category: { LA: 'light', MA: 'medium', HA: 'heavy' }[type],
            base: row.ac,
            ...(type === 'MA' && { dexCap: 2 }),
            ...(type === 'HA' && { dexCap: 0 }),
        };

    const abilities = [
        ...shieldAbilities(type === 'S' ? num(row.ac) : undefined, ctx),
        ...effects.abilities,
    ];

    if (abilities.length > 0) body.abilities = abilities;

    const manual = [
        ...new Set([
            ...effects.manual,
            ...Object.keys(row).filter(
                (f) => OTHER_EFFECT_FIELDS.test(f) && !EFFECT_FIELD_SET.has(f)
            ),
        ]),
    ];

    for (const field of manual)
        ctx.issues.push(
            issue('MANUAL_ITEM_EFFECT', `${ctx.path}.${field}`, 'warning')
        );

    const notes = itemNotes(row, ctx, { hasWeapon, manual });

    return { kind: 'artifacts', body, notes };
};
