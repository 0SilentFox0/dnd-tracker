import {
    attributesOf,
    type SpellMagic,
    stepRow,
    textRef,
} from '@/lib/utils/battle/kit';
import { signed } from '@/lib/utils/common/format';
import type {
    MitigateResult,
    RuleSystemMagic,
    SpellPowerSource,
} from '@/lib/utils/rules/systems/types';
import {
    ACTION_SLOT,
    apAt,
    applyWfrpCrit,
    asLocation,
    bonus,
    CHARACTERISTIC_KEYS,
    computeWfrpDamage,
    damageResult,
    damageStep,
    damageSteps,
    editionOf,
    grantedApAt,
    hasTalent,
    hitLocation,
    martyrRedirect,
    nonMetalApAt,
    participantChars,
    participantStats,
    rollCrit,
    sideOf,
    targetHasTag,
    wardSaved,
    withFireWounds,
} from '@/systems/wfrp/rules/public';
import { entryReaches } from '@/systems/wfrpmagic/rules/attribute-tags';
import { channelGainUpdate } from '@/systems/wfrpmagic/rules/channel-gain';
import { castVariantOf } from '@/systems/wfrpmagic/rules/variant';
import type { BattleParticipant } from '@/types/battle';

type Ctx<K extends 'spellPower' | 'soakSpellDamage'> = Parameters<
    NonNullable<RuleSystemMagic[K]>
>[0];

const canonMagic = (
    rules: Ctx<'spellPower'>['rules'],
    spell: SpellPowerSource
) =>
    editionOf(rules).magicModel === 'canon5e'
        ? spell.definition.casting?.magic
        : undefined;

const isCharacteristic = (
    key: string
): key is (typeof CHARACTERISTIC_KEYS)[number] =>
    (CHARACTERISTIC_KEYS as readonly string[]).includes(key);

const HOLY_HATRED_WOUNDS = 2;

/** Flat spell power (p235): the listed Damage plus WPB for a magic missile, plus the scaling bonus and overcast; dice-less spells only */
export const wfrpSpellPower: NonNullable<RuleSystemMagic['spellPower']> = (
    c
): ReturnType<NonNullable<RuleSystemMagic['spellPower']>> => {
    const magic = canonMagic(c.rules, c.spell);

    const listed = c.spell.definition.damageBonus;

    if (!magic || listed === undefined) return undefined;

    const chars = participantChars(c.caster);

    const wpb = magic.missile ? bonus(chars, 'wp') : 0;

    const scaled =
        magic.scale && isCharacteristic(magic.scale)
            ? bonus(chars, magic.scale)
            : 0;

    const variant = castVariantOf(c.spell.definition.effects);

    const variantBonus = variant?.bonus ?? 0;

    const total = variant?.noDamage
        ? 0
        : listed + wpb + scaled + c.overcastDamage + variantBonus;

    const wrath =
        magic.kind === 'miracle' && hasTalent(c.caster, 'holyHatred')
            ? HOLY_HATRED_WOUNDS
            : 0;

    const rows = [
        stepRow(textRef('battleWfrp.damage.steps.spell'), signed(listed)),
        ...(wpb
            ? [stepRow(textRef('battleWfrp.damage.steps.wpb'), signed(wpb))]
            : []),
        ...(scaled
            ? [
                  stepRow(
                      textRef('battleWfrp.damage.steps.spellScale'),
                      signed(scaled)
                  ),
              ]
            : []),
        ...(variantBonus && !variant?.noDamage
            ? [
                  stepRow(
                      textRef('battleWfrp.damage.steps.variant'),
                      signed(variantBonus)
                  ),
              ]
            : []),
        ...(c.overcastDamage
            ? [
                  stepRow(
                      textRef('battleWfrp.damage.steps.overcast'),
                      signed(c.overcastDamage)
                  ),
              ]
            : []),
    ];

    return {
        damage: total + wrath,
        heal: total,
        breakdown: [
            ...rows,
            ...(wrath
                ? [
                      stepRow(
                          textRef('battleWfrp.damage.steps.holyHatred'),
                          signed(wrath)
                      ),
                  ]
                : []),
        ],
    };
};

const isFireSpell = (
    spell: SpellPowerSource,
    magic: SpellMagic,
    target: BattleParticipant
): boolean =>
    attributesOf(magic).some(
        (a) => a.condition === 'ablaze' && entryReaches(a, target)
    ) || spell.definition.effects.some((e) => e.damageType === 'fire');

function ignoredOf(
    magic: SpellMagic | undefined,
    variant?: ReturnType<typeof castVariantOf>
) {
    return {
        tb: magic?.ignore === 'tbAp',
        ap: magic?.ignore === 'ap' || magic?.ignore === 'tbAp',
        metal: magic?.ignore === 'metalAp' || variant?.ignore === 'metalAp',
    };
}

/** Bonus damage of a spell against tagged targets; null when the spell passes the target by */
function taggedBonusOf(
    { tagged }: SpellMagic,
    target: BattleParticipant,
    sl: number
): number | null {
    const hits = (tags: readonly string[] | undefined) =>
        !!tags?.some((t) => targetHasTag(target, t));

    if (
        (tagged?.only && !hits(tagged.only)) ||
        (tagged?.except && hits(tagged.except))
    )
        return null;

    return tagged?.bonus && hits(tagged.bonus.tags)
        ? Math.floor(sl / tagged.bonus.perSl)
        : 0;
}

/** Soak of a spell hit (p235): TB and AP of the struck location, minimum 1, Critical Damage on a critical cast */
export const wfrpSoakSpellDamage = (
    c: Ctx<'soakSpellDamage'>,
    soakBonus = 0
): MitigateResult | undefined => {
    const magic = canonMagic(c.rules, c.spell);

    if (!magic || c.amount <= 0) return undefined;

    const martyr = martyrRedirect(
        c.target,
        c.participants,
        c.caster.basicInfo.id
    );

    if (martyr) {
        const taken = wfrpSoakSpellDamage(
            { ...c, target: martyr.guardian, participants: undefined },
            martyr.soakBonus
        );

        return taken && { ...taken, redirectTo: martyr.guardian.basicInfo.id };
    }

    const { target } = c;

    const cast = ACTION_SLOT.read(c.castDetails)?.cast;

    const taggedBonus = taggedBonusOf(magic, target, cast?.sl ?? 0);

    if (taggedBonus === null) return damageResult();

    const fireSpell = isFireSpell(c.spell, magic, target);

    const warded = wardSaved(target, c.rng, {
        magical: true,
        ranged: true,
        fire: fireSpell,
    });

    if (warded) return warded;

    const edition = editionOf(c.rules);

    const split = edition.hitLocationModel === 'side';

    const spot = magic.missile && cast ? hitLocation(cast.roll, split) : 'body';

    const location = asLocation(spot);

    const ignored = ignoredOf(magic, castVariantOf(c.spell.definition.effects));

    const stats = participantStats(target);

    const worn = ignored.metal
        ? nonMetalApAt(stats, location)
        : apAt(stats, location);

    const base = computeWfrpDamage({
        weapon: c.amount,
        sb: 0,
        netSl: 0,
        tb: ignored.tb ? 0 : (stats?.tb ?? 0) + soakBonus,
        ap: ignored.ap ? 0 : Math.max(worn, grantedApAt(target, location)),
        extra: taggedBonus ? [{ key: 'tagged', value: taggedBonus }] : [],
    });

    const steps = damageSteps(base, 'spell');

    const crit =
        cast?.critBonus === 'criticalDamage'
            ? rollCrit(
                  location,
                  c.rules,
                  c.rng,
                  undefined,
                  0,
                  sideOf(spot),
                  stats?.tb ?? 0
              )
            : undefined;

    if (crit?.bonusDamage) steps.push(damageStep('crit', crit.bonusDamage));

    const amount = base.total + (crit?.bonusDamage ?? 0);

    const fire = amount > 0 && fireSpell;

    const attackerUpdate = channelGainUpdate(c.spell, amount);

    return {
        ...damageResult(amount, steps),
        ...(attackerUpdate && { attackerUpdate }),
        ...((crit || fire) && {
            afterHit: (p: BattleParticipant, round: number) => {
                const burned = fire ? withFireWounds(p, amount) : p;

                return crit
                    ? applyWfrpCrit(burned, crit, round, edition, {
                          rng: c.rng,
                          rules: c.rules,
                      })
                    : { participant: burned, message: '' };
            },
        }),
    };
};
