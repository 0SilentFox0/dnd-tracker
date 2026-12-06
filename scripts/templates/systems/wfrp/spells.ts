import { descriptionIssues, type Row } from './common';
import { spellPowerIssues } from './spell-damage';
import {
    castModOk,
    castValueIssues,
    channelGainOk,
    CHAR_STAT_KEYS,
    choiceEffectOk,
    grantMiscOk,
    isRiderChoice,
    isSelfCleanse,
    onCritTakenOk,
    type SupportEffect,
    supportKindOf,
    UNTIMED_SUPPORTS,
} from './spells-grants';
export type { SupportEffect };
import { attributeEntryIssues } from './spells-attribute';
import { anchoredZoneIssues, templateZoneIssues } from './spells-zone';
import { unitTraits } from './units';

import { isRecord } from '@/lib/utils/common/is-record';
import { BATTLE_MAP_KINDS } from '@/lib/utils/spells/model/execution';
import { GrantSpellSchema } from '@/lib/utils/spells/model/grant-spell-schema';
import type { SpellMagicKind } from '@/lib/utils/spells/model/schema';
import { WFRP_CONDITION_KEYS } from '@/systems/wfrp/constants/conditions';
import {
    WfrpTestModSchema,
    WfrpWeaponQualitySchema,
} from '@/systems/wfrp/rules/ability-effects';
import {
    NO_OVERCAST_KINDS,
    PRAYER_KINDS,
} from '@/systems/wfrp/rules/magic/constants';
import { DISARM_CONDITION } from '@/systems/wfrp/rules/magic/disarm-marker';
import { WFRP_TEST_KEYS } from '@/systems/wfrp/rules/magic/test-keys';
import { DIFFICULTY_SL } from '@/systems/wfrp/rules/percentile/difficulty';
import { TALENT_KINDS } from '@/systems/wfrp/rules/trait-kinds';

const UTILITY_BODY_KINDS = ['wfrpCorruption', 'wfrpAilment', 'wfrpCrit'];

export const GRIM_SPELL_KINDS = [
    'petty',
    'arcane',
    'hedge',
    'witchcraft',
    'chaos',
    'blessing',
    'miracle',
] as const satisfies readonly SpellMagicKind[];

export type GrimSpellKind = (typeof GRIM_SPELL_KINDS)[number];

export const GRIM_DARK_LISTS = ['Pact Rites', 'Grave Rites'] as const;

export const GRIM_CORE_SPELL_LISTS: Record<GrimSpellKind, readonly string[]> = {
    petty: ['Cantrips'],
    arcane: ['School of Embers', 'School of Gloam'],
    hedge: ['Fenlore'],
    witchcraft: ['Thornwitchery'],
    chaos: [...GRIM_DARK_LISTS],
    blessing: ['Hearth Rites'],
    miracle: ['Hearth Rites'],
};

export const GRIM_ARCANE_LISTS = [
    'School of Embers',
    'School of Gloam',
    'School of Radiance',
    'School of Alloy',
    'School of Verdance',
    'School of Firmament',
    'School of Dusk',
    'School of Wilds',
    'Common Arcana',
] as const;

export const GRIM_CULT_LISTS = [
    'Hearth Rites',
    'Rites of the Tide',
    'Rites of the Still Hour',
    'Rites of the Banner',
    'Rites of the Gambler',
    'Rites of the Green Cradle',
    'Rites of Mercy',
    'Rites of the Forged Crown',
    'Rites of the Deep Wood',
    'Rites of the Winter Wolf',
    'Rites of the Scales',
    'Rites of the Forge-Fathers',
] as const;

export const GRIM_SPELL_LISTS: Record<GrimSpellKind, readonly string[]> = {
    petty: ['Cantrips'],
    arcane: GRIM_ARCANE_LISTS,
    hedge: ['Fenlore'],
    witchcraft: ['Thornwitchery'],
    chaos: GRIM_DARK_LISTS,
    blessing: GRIM_CULT_LISTS,
    miracle: GRIM_CULT_LISTS,
};

export const SPELL_CN_BANDS: Record<GrimSpellKind, readonly [number, number]> =
    {
        petty: [0, 0],
        arcane: [0, 20],
        hedge: [0, 12],
        witchcraft: [3, 18],
        chaos: [3, 18],
        blessing: [0, 0],
        miracle: [0, 0],
    };

export const SPELL_KEYS: readonly string[] = [
    'slug',
    'name',
    'level',
    'cost',
    'description',
    'casting',
    'targeting',
    'resolution',
    'dice',
    'damageBonus',
    'upcastDice',
    'spellEffects',
    'ingredients',
    'componentFlags',
    'lists',
    'executionMode',
    // native rows only
    'concentration',
];

export const INGREDIENT_PENCE = [6, 240] as const;

const PENCE_PER_GP = 240;

const INGREDIENT_KINDS: readonly string[] = [
    'arcane',
    'hedge',
    'witchcraft',
    'chaos',
];

export const FORBIDDEN_CONDITIONS: readonly string[] = [
    'unconscious',
    'surprised',
];

const TARGETING_KINDS: readonly string[] = [
    'self',
    'ally',
    'enemy',
    'area',
    'template',
];

const TOUCH_FEET = 5;

const isBarrierZone = (zone: unknown): boolean =>
    isRecord(zone) &&
    (isRecord(zone.barrier) || isRecord(zone.blocksMissiles));

const isGrimKind = (kind: unknown): kind is GrimSpellKind =>
    (GRIM_SPELL_KINDS as readonly unknown[]).includes(kind);

export function spellMagicOf(row: Row): { cn: number; kind: string } | null {
    const casting = row.casting;

    const magic = isRecord(casting) ? casting.magic : undefined;

    return isRecord(magic) &&
        typeof magic.cn === 'number' &&
        typeof magic.kind === 'string'
        ? { cn: magic.cn, kind: magic.kind }
        : null;
}

const SPELL_ROLL = { spellRoll: 100 };

const SUMMON_KEYS: readonly string[] = [
    'kind',
    'unitId',
    'at',
    'count',
    'duration',
    'startCondition',
    'endsWithCaster',
];

const TRANSFORM_KEYS: readonly string[] = [
    'kind',
    'unitId',
    'options',
    'perTarget',
    'revertAtZero',
    'duration',
];

function summonIssues(rec: Record<string, unknown>, issues: string[]) {
    if (rec.at !== undefined && rec.at !== 'target')
        issues.push('summon "at" must be "target"');

    if (typeof rec.unitId !== 'string' || rec.unitId === '')
        issues.push('summon needs a unitId (groups and tiers are not used)');

    for (const key of Object.keys(rec))
        if (!SUMMON_KEYS.includes(key))
            issues.push(`summon field "${key}" is not used by Grim spells`);

    const start = rec.startCondition;

    if (start === undefined) return;

    if (
        typeof start !== 'string' ||
        !(WFRP_CONDITION_KEYS as readonly string[]).includes(start)
    )
        issues.push(
            `summon startCondition "${String(start)}" is not a wfrp condition`
        );
    else if (FORBIDDEN_CONDITIONS.includes(start))
        issues.push(`summon startCondition "${start}" is not allowed`);
}

function giftSpellIssues(rec: Record<string, unknown>, issues: string[]) {
    if (!GrantSpellSchema.safeParse(rec).success)
        issues.push('grantSpell needs maxLevel and a duration');
}

const TELEPORT_KEYS: readonly string[] = ['kind', 'feet'];

function teleportIssues(rec: Record<string, unknown>, issues: string[]) {
    for (const key of Object.keys(rec))
        if (!TELEPORT_KEYS.includes(key))
            issues.push(`teleportSelf field "${key}" is not used by Grim spells`);
}

function transformIssues(rec: Record<string, unknown>, issues: string[]) {
    for (const key of Object.keys(rec))
        if (!TRANSFORM_KEYS.includes(key))
            issues.push(`transform field "${key}" is not used by Grim spells`);

    if (rec.revertAtZero !== true)
        issues.push('transform needs revertAtZero true');

    if (!isRecord(rec.duration)) issues.push('transform needs a duration');

    const forms = Array.isArray(rec.options) ? rec.options : [];

    const named = typeof rec.unitId === 'string' && rec.unitId !== '';

    if (named === forms.length > 0)
        issues.push('transform needs either a unitId or options');

    if (forms.length > 0 && !forms.every((f) => typeof f === 'string' && f))
        issues.push('transform options must be unit ids');
}

function choiceIssues(rec: Record<string, unknown>, issues: string[]) {
    const options = Array.isArray(rec.options) ? rec.options : [];

    if (options.length < 2) issues.push('chooseOne needs at least 2 options');

    for (const o of options) {
        const option = isRecord(o) ? o : {};

        if (option.kind === 'summon') summonIssues(option, issues);
        else if (option.kind === 'transform') transformIssues(option, issues);
        else if (option.kind === 'grantAbility') grantIssues(option, issues);
        else if (choiceEffectOk(option)) continue;
        else
            issues.push(
                `chooseOne option "${String(option.kind)}" is not allowed (summon, transform, grantAbility, spell-roll heal, wfrpCleanse or wfrpAilment only)`
            );
    }
}

const GRANT_TRAIT_KINDS: readonly string[] = [
    'wfrpArmour',
    'wfrpWard',
    'wfrpCreature',
    'wfrpPassion',
    'wfrpPsychology',
    'wfrpRegenerate',
    'wfrpAttack',
    'note',
    'applyCondition',
];

const GRANT_STATS: readonly string[] = [
    'attackBonus',
    'maxHp',
    'initiative',
    'speed',
    ...CHAR_STAT_KEYS,
];

const immunityOk = (conditions: unknown): boolean =>
    conditions === 'all' ||
    (Array.isArray(conditions) &&
        conditions.length > 0 &&
        conditions.every(
            (c) =>
                c === 'fear' ||
                c === 'hatred' ||
                c === 'animosity' ||
                c === 'psychology' ||
                (WFRP_CONDITION_KEYS as readonly unknown[]).includes(c)
        ));

function grantIssues(rec: Record<string, unknown>, issues: string[]) {
    const ability = isRecord(rec.ability) ? rec.ability : null;

    const nested =
        ability && Array.isArray(ability.effects) ? ability.effects : [];

    if (!ability || nested.length === 0)
        return void issues.push('grantAbility needs an ability with effects');

    if (
        rec.consumeOnUse !== true &&
        nested.some((n) => isRecord(n) && n.kind === 'wfrpReroll')
    )
        issues.push('wfrpReroll must be a one-shot grant (consumeOnUse)');

    for (const n of nested) {
        const e = isRecord(n) ? n : {};

        const ok =
            (e.kind === 'wfrpTalent' &&
                (TALENT_KINDS as readonly unknown[]).includes(e.talent)) ||
            (typeof e.kind === 'string' &&
                GRANT_TRAIT_KINDS.includes(e.kind)) ||
            (e.kind === 'wfrpTestMod' &&
                WfrpTestModSchema.safeParse(e).success) ||
            (e.kind === 'wfrpOnCritTaken' && onCritTakenOk(e)) ||
            grantMiscOk(e) ||
            (e.kind === 'wfrpCastMod' && castModOk(e)) ||
            (e.kind === 'wfrpWeaponQuality' &&
                WfrpWeaponQualitySchema.safeParse(e).success) ||
            (e.kind === 'flag' && e.flag === 'sense') ||
            (e.kind === 'flag' && e.flag === 'noSpellcasting') ||
            (e.kind === 'flag' &&
                e.flag === 'conditionImmunity' &&
                immunityOk(e.conditions)) ||
            e.kind === 'emitLight' ||
            (e.kind === 'modifyStat' &&
                typeof e.stat === 'string' &&
                GRANT_STATS.includes(e.stat));

        if (!ok)
            issues.push(
                `granted effect "${String(e.kind)}" is not honoured by the wfrp engine`
            );
    }
}

interface EffectKinds {
    power: string | null;
    choiceAlly: boolean;
    summonAtTarget: boolean;
    riderChoice: boolean;
    supports: SupportEffect[];
}

const isPercentOfDamage = (amount: unknown) =>
    isRecord(amount) && amount.percentOf === 'eventDamage';

/** A rider rides on the power of the same spell and has no duration: drain max HP from the damage dealt, or heal the caster for a share of it */
function riderKindOf(e: Record<string, unknown>): string | null {
    if (
        e.kind === 'maxHpBoost' &&
        e.reduce === true &&
        e.fromDamageDealt === true &&
        isPercentOfDamage(e.amount)
    )
        return 'maxHpBoost';

    if (e.kind === 'wfrpChannelGain' && channelGainOk(e)) return 'channelGain';

    return e.kind === 'heal' && isPercentOfDamage(e.amount) ? 'heal' : null;
}

function effectIssues(effects: unknown[], issues: string[]): EffectKinds {
    const found: EffectKinds = {
        power: null,
        choiceAlly: false,
        summonAtTarget: false,
        riderChoice: false,
        supports: [],
    };

    let powers = 0;

    let riders = 0;

    for (const e of effects) {
        const rec = isRecord(e) ? e : {};

        const k = rec.kind;

        if (isSelfCleanse(rec)) continue;

        const support = supportKindOf(rec);

        if (support) {
            found.supports.push(support);

            if (!UNTIMED_SUPPORTS.includes(support) && !isRecord(rec.duration))
                issues.push(`${support} effect needs a duration`);

            if (support === 'summon') {
                summonIssues(rec, issues);

                if (rec.at === 'target') found.summonAtTarget = true;
            }

            if (support === 'giftSpell') giftSpellIssues(rec, issues);

            if (support === 'teleport') teleportIssues(rec, issues);

            if (support === 'choice') {
                choiceIssues(rec, issues);

                const options = (Array.isArray(rec.options) ? rec.options : []).filter(isRecord);

                if (options.some((o) => o.kind === 'heal')) found.power ??= 'heal';

                if (options.some(choiceEffectOk)) found.choiceAlly = true;

                if (isRiderChoice(rec)) found.riderChoice = true;
            }

            if (support === 'grant') grantIssues(rec, issues);

            if (support === 'zone') anchoredZoneIssues(rec, issues);

            continue;
        }

        const rider = riderKindOf(rec);

        if (rider) {
            riders += 1;

            if (rec.duration !== undefined)
                issues.push(`${rider} rider takes no duration`);

            if (rider === 'heal' && rec.target !== 'self')
                issues.push('heal rider must target "self"');

            continue;
        }

        if (k !== 'dealDamage' && k !== 'heal') {
            issues.push(
                `effect "${String(k)}" is not allowed (dealDamage, heal, flag sense, modifyStat speed/initiative/characteristic, charm, grantAbility, summon, chooseOne or a damage rider only)`
            );

            continue;
        }

        powers += 1;

        found.power ??= k;

        if (JSON.stringify(rec.amount) !== JSON.stringify(SPELL_ROLL))
            issues.push(`${k} amount must be { spellRoll: 100 }`);

        if (k === 'dealDamage' && rec.damageType !== 'magic')
            issues.push('dealDamage needs damageType "magic"');
    }

    if (powers > 1) issues.push('a spell may have at most one power effect');

    if (riders > 0 && powers === 0)
        issues.push('a rider needs a damage or heal power in the same spell');

    return found;
}

function targetingIssues(
    targeting: unknown,
    effect: EffectKinds,
    hasAttribute: boolean,
    issues: string[]
) {
    if (!isRecord(targeting)) return void issues.push('targeting is required');

    const { kind, side, shape } = targeting;

    if (typeof kind !== 'string' || !TARGETING_KINDS.includes(kind))
        return void issues.push(
            `targeting "${String(kind)}" is not used by Grim spells`
        );

    if (kind === 'template' && shape !== 'circle' && shape !== 'line')
        issues.push('template targeting must be a "circle" or a "line"');

    if (isBarrierZone(targeting.zone)) {
        if (kind !== 'template' || side !== 'all')
            issues.push('a barrier zone needs a template with side "all"');

        if (targeting.range !== TOUCH_FEET)
            issues.push(`a barrier zone is cast at range ${TOUCH_FEET}`);

        return;
    }

    if (effect.supports.length > 0) {
        const hostileOnly =
            effect.supports.every((s) => s === 'grant' || s === 'body') &&
            (kind === 'enemy' ||
                ((kind === 'area' || kind === 'template') && side === 'enemy'));

        if (hasAttribute && !hostileOnly)
            issues.push('a support spell cannot carry an attribute');

        for (const support of new Set(effect.supports)) {
            const alliedArea =
                (support === 'grant' || support === 'cleanse') &&
                (kind === 'area' || kind === 'template') &&
                side === 'ally';

            const hostileGrant =
                support === 'grant' &&
                (kind === 'enemy' ||
                    ((kind === 'area' || kind === 'template') &&
                        side === 'enemy'));

            const fits =
                support === 'charm'
                    ? kind === 'enemy'
                    : support === 'zone'
                  ? kind === 'self'
                  : support === 'summon' && effect.summonAtTarget
                    ? kind === 'enemy' ||
                      ((kind === 'area' || kind === 'template') &&
                          side === 'enemy')
                  : support === 'teleport'
                    ? kind === 'template' && shape === 'circle' && side === 'all'
                  : support === 'body'
                      ? true
                      : support === 'choice' && effect.riderChoice
                        ? kind === 'enemy'
                      : support === 'choice' && effect.choiceAlly
                        ? kind === 'self' || kind === 'ally'
                        : support === 'fortune' ||
                            support === 'giftSpell' ||
                            support === 'summon' ||
                            support === 'choice'
                          ? kind === 'self'
                      : kind === 'self' ||
                        kind === 'ally' ||
                        alliedArea ||
                        hostileGrant;

            if (!fits)
                issues.push(
                    `targeting "${kind}" does not fit a ${support} spell`
                );
        }

        return;
    }

    const heals = effect.power === 'heal';

    if (heals && hasAttribute)
        issues.push('a heal spell cannot carry an attribute');

    const allied =
        kind === 'ally' ||
        ((kind === 'area' || kind === 'template') && side === 'ally');

    const hostile =
        kind === 'enemy' ||
        ((kind === 'area' || kind === 'template') && side === 'enemy');

    if (heals && !allied)
        issues.push(
            `targeting "${kind}"${typeof side === 'string' ? ` (${side})` : ''} does not fit a heal spell`
        );

    if (!heals && !hostile)
        issues.push(
            `targeting "${kind}"${typeof side === 'string' ? ` (${side})` : ''} does not fit a harmful spell`
        );
}

function ingredientIssues(
    row: Row,
    kind: string | undefined,
    issues: string[]
) {
    const list = row.ingredients;

    const has = Array.isArray(list) && list.length > 0;

    if (has && kind && !INGREDIENT_KINDS.includes(kind))
        issues.push(`ingredients are not allowed for ${kind}`);

    if (has && list.length > 1)
        issues.push('a spell may have at most one ingredient');

    if (has) {
        const [first] = list as unknown[];

        const i = isRecord(first) ? first : {};

        if (i.qty !== 1 || i.consumed !== true || i.focus !== false)
            issues.push(
                'ingredient must have qty 1, consumed true, focus false'
            );

        const pence =
            typeof i.minGp === 'number'
                ? Number((i.minGp * PENCE_PER_GP).toFixed(6))
                : NaN;

        if (
            !Number.isInteger(pence) ||
            pence < INGREDIENT_PENCE[0] ||
            pence > INGREDIENT_PENCE[1]
        )
            issues.push(
                `ingredient price ${typeof i.minGp === 'number' ? pence : String(i.minGp)} p is outside ${INGREDIENT_PENCE[0]}–${INGREDIENT_PENCE[1]} p (whole pence)`
            );
    }

    const flags = row.componentFlags;

    const exact =
        isRecord(flags) &&
        Object.keys(flags).length === 3 &&
        flags.v === true &&
        flags.s === true &&
        flags.m === true;

    if (has !== (flags !== undefined) || (has && !exact))
        issues.push(
            'componentFlags must be { v, s, m: true } exactly when there is an ingredient'
        );
}

const RESOLUTION_KINDS: readonly unknown[] = ['auto', 'systemTest'];

function resolutionIssues(resolution: unknown, issues: string[]) {
    if (resolution === undefined) return;

    const r = isRecord(resolution) ? resolution : {};

    if (!RESOLUTION_KINDS.includes(r.kind))
        return void issues.push(
            `resolution kind "${String(r.kind)}" is not used by Grim spells (auto or systemTest)`
        );

    if (r.kind !== 'systemTest') return;

    if (typeof r.test !== 'string' || !WFRP_TEST_KEYS.includes(r.test))
        issues.push(`systemTest test "${String(r.test)}" is not a wfrp test`);

    if (
        r.difficulty !== undefined &&
        !(typeof r.difficulty === 'string' && r.difficulty in DIFFICULTY_SL)
    )
        issues.push(
            `systemTest difficulty "${String(r.difficulty)}" is not a wfrp difficulty`
        );

    if (
        r.slPenaltyPer !== undefined &&
        !(Number.isInteger(r.slPenaltyPer) && (r.slPenaltyPer as number) >= 1)
    )
        issues.push('systemTest slPenaltyPer must be a positive integer');

    if (r.onPass !== undefined && r.onPass !== 'none' && r.onPass !== 'half')
        issues.push(`systemTest onPass "${String(r.onPass)}" is not allowed`);
}

/** Grim-specific checks of one spells.json row; the resource schema is checked by validateRows. */
export function spellIssues(row: Row): string[] {
    const issues: string[] = [];

    for (const key of Object.keys(row))
        if (!SPELL_KEYS.includes(key))
            issues.push(`column "${key}" is not used by Grim spells`);

    const casting = row.casting;

    const magic =
        isRecord(casting) && isRecord(casting.magic) ? casting.magic : null;

    if (!magic) issues.push('casting.magic is required');
    else if (Object.keys(casting as object).length > 1)
        issues.push('casting may hold only magic');

    const kind = magic && isGrimKind(magic.kind) ? magic.kind : undefined;

    if (magic && !kind)
        issues.push(`kind "${String(magic.kind)}" is not used by Grim spells`);

    if (magic && kind) {
        const [min, max] = SPELL_CN_BANDS[kind];

        if (
            !Number.isInteger(magic.cn) ||
            (magic.cn as number) < min ||
            (magic.cn as number) > max
        )
            issues.push(
                `CN ${String(magic.cn)} is outside ${min}–${max} for ${kind}`
            );

        if (magic.overcast === 'targets')
            issues.push('overcast "targets" is not supported by the engine');
        else if (magic.overcast !== null && magic.overcast !== 'dice')
            issues.push(
                `overcast ${JSON.stringify(magic.overcast)} is not allowed for ${kind}`
            );
        else if (magic.overcast === 'dice' && NO_OVERCAST_KINDS.has(kind))
            issues.push(`overcast "dice" is not allowed for ${kind}`);
    }

    if (row.cost !== 'action') issues.push('cost must be "action"');

    if (row.level !== 1) issues.push('level must be 1');

    const lists = Array.isArray(row.lists) ? row.lists : [];

    if (kind) {
        const allowed = GRIM_SPELL_LISTS[kind];

        const strings = lists.map(String);

        const bad =
            lists.length < 1 ||
            (kind !== 'blessing' && lists.length !== 1) ||
            new Set(strings).size !== strings.length ||
            strings.some((name) => !allowed.includes(name));

        if (bad)
            issues.push(
                `lists must be ${kind === 'blessing' ? 'unique entries of' : 'one of'}: ${allowed.join(', ')}`
            );
    }

    resolutionIssues(row.resolution, issues);

    const effects = (
        Array.isArray(row.spellEffects) ? row.spellEffects : []
    ).filter(
        (e) =>
            !(
                row.executionMode === 'utility' &&
                isRecord(e) &&
                (['askDm', 'sheetEffect', 'worldTravel'].includes(
                    String(e.kind)
                ) ||
                    BATTLE_MAP_KINDS.includes(String(e.kind)))
            )
    );

    const effect = effectIssues(effects, issues);

    issues.push(...castValueIssues(effects, row.targeting));

    const hasPower = effect.power !== null;

    const dice = typeof row.dice === 'number' ? row.dice : 0;

    const attributes = magic
        ? ([] as unknown[]).concat(magic.attribute ?? []).filter(isRecord)
        : [];

    const attribute = attributes.length > 0 ? attributes : null;

    const manual =
        row.executionMode === 'manual' || row.executionMode === 'utility';

    const flat = row.damageBonus !== undefined;

    const zone = isRecord(row.targeting) ? row.targeting.zone : undefined;

    templateZoneIssues(zone, issues);

    if (
        row.executionMode !== undefined &&
        row.executionMode !== 'native' &&
        !manual
    )
        issues.push('executionMode must be "native", "manual" or "utility"');

    if (
        row.concentration !== undefined &&
        (typeof row.concentration !== 'boolean' || manual)
    )
        issues.push('concentration must be a boolean on a native spell');

    const tabled = effects.filter(
        (e) =>
            !(
                row.executionMode === 'utility' &&
                isRecord(e) &&
                UTILITY_BODY_KINDS.includes(String(e.kind))
            )
    );

    if (manual) {
        if (tabled.length > 0 || attribute || dice !== 0 || flat)
            issues.push(
                'manual spells carry no effect, attribute, dice or damageBonus (the table resolves them)'
            );
    } else {
        if (hasPower !== (dice >= 1 || flat))
            issues.push(
                'a spell with an effect needs dice ≥ 1 or a damageBonus, and one without needs neither'
            );

        if (dice >= 1 && flat)
            issues.push('dice and damageBonus are alternatives');

        if (flat && !Number.isInteger(row.damageBonus))
            issues.push('damageBonus must be an integer');

        if (effects.length === 0 && !attribute && !isRecord(zone))
            issues.push('spell has neither an effect nor an attribute');
    }

    for (const entry of attribute ?? []) {
        const condition = String(entry.condition);

        if (condition === DISARM_CONDITION) continue;

        if (!(WFRP_CONDITION_KEYS as readonly string[]).includes(condition))
            issues.push(
                `attribute condition "${condition}" is not a wfrp condition`
            );
        else if (FORBIDDEN_CONDITIONS.includes(condition))
            issues.push(`attribute condition "${condition}" is not allowed`);

        attributeEntryIssues(
            entry,
            (WFRP_CONDITION_KEYS as readonly string[]).filter(
                (k) => !FORBIDDEN_CONDITIONS.includes(k)
            ),
            issues
        );
    }

    if (
        !manual &&
        (row.targeting !== undefined || effects.length > 0 || attribute)
    )
        targetingIssues(row.targeting, effect, !!attribute, issues);

    const upcast = row.upcastDice;

    if (magic?.overcast === 'dice') {
        if (upcast !== 1 || (dice < 1 && !flat))
            issues.push(
                'overcast "dice" needs upcastDice 1 and dice ≥ 1 or a damageBonus'
            );
    } else if (upcast !== undefined)
        issues.push('upcastDice needs overcast "dice"');

    ingredientIssues(row, kind, issues);

    issues.push(...spellPowerIssues(row, manual ? null : effect.power));

    issues.push(...descriptionIssues(row));

    return issues;
}

export function castCeiling(unit: Row, kind: string): number {
    const base =
        isRecord(unit.characteristics) && isRecord(unit.characteristics.base)
            ? unit.characteristics.base
            : {};

    const stat = (key: string) =>
        typeof base[key] === 'number' ? (base[key] as number) : 0;

    const sl = PRAYER_KINDS.has(kind as SpellMagicKind)
        ? Math.floor(stat('fel') / 10)
        : Math.floor(stat('int') / 10) - unitTraits(unit).ap;

    return Math.max(0, sl);
}

export function unitSpellIssues(unit: Row, spells: Map<string, Row>): string[] {
    const known = Array.isArray(unit.knownSpells)
        ? unit.knownSpells.map(String)
        : [];

    return known.flatMap((name) => {
        const row = spells.get(name);

        const magic = row ? spellMagicOf(row) : null;

        if (!magic) return [];

        const ceiling = castCeiling(unit, magic.kind);

        return magic.cn > ceiling
            ? [
                  `knownSpells "${name}" CN ${magic.cn} is above the best SL ${ceiling} this unit can reach`,
              ]
            : [];
    });
}
