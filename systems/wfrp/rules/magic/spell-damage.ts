import { bonus } from '../characteristics/derive';
import { CHARACTERISTIC_KEYS } from '../characteristics/constants';
import { applyWfrpCrit } from '../combat/crit-effect';
import { rollCrit } from '../combat/crit-table';
import { computeWfrpDamage } from '../combat/damage';
import { asLocation, hitLocation, sideOf } from '../combat/location';
import { martyrRedirect } from '../combat/martyr';
import {
    apAt,
    nonMetalApAt,
    participantChars,
    participantStats,
} from '../combat/participant';
import { editionOf } from '../edition';
import { ACTION_SLOT } from '../slots';
import { targetHasTag } from '../traits/creature';
import { grantedApAt } from '../traits/granted-armour';
import { withFireWounds } from '../traits/regeneration';
import { wardRoll } from '../traits/size';
import { hasTalent } from '../traits/talents';
import { entryReaches } from './attribute-tags';
import { channelGainUpdate } from './channel-gain';
import { castVariantOf } from './variant';

import type { SpellMagic } from '@/lib/utils/battle/kit';
import { stepRow } from '@/lib/utils/battle/kit';
import { dynamicTextRef, textRef } from '@/lib/utils/battle/kit';
import { attributesOf } from '@/lib/utils/battle/kit';
import { signed } from '@/lib/utils/common/format';
import type {
    MitigateResult,
    MitigateStep,
    RuleSystemMagic,
    SpellPowerSource,
} from '@/lib/utils/rules/systems/types';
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

const step = (key: string, value: number): MitigateStep => ({
    key,
    value,
    label: dynamicTextRef(`battleWfrp.damage.steps.${key}`),
    side: key === 'tb' || key === 'ap' ? 'target' : 'attacker',
});

const totalLabel = textRef('battleWfrp.damage.total');

const isFireSpell = (
    spell: SpellPowerSource,
    magic: SpellMagic,
    target: BattleParticipant
): boolean =>
    attributesOf(magic).some(
        (a) => a.condition === 'ablaze' && entryReaches(a, target)
    ) ||
    spell.definition.effects.some((e) => e.damageType === 'fire');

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

        return (
            taken && { ...taken, redirectTo: martyr.guardian.basicInfo.id }
        );
    }

    const { target } = c;

    const tagged = magic.tagged;

    const hits = (tags: readonly string[] | undefined) =>
        !!tags?.some((t) => targetHasTag(target, t));

    if (
        (tagged?.only && !hits(tagged.only)) ||
        (tagged?.except && hits(tagged.except))
    )
        return { amount: 0, steps: [], totalLabel };

    const taggedBonus =
        tagged?.bonus && hits(tagged.bonus.tags)
            ? Math.floor(
                  (ACTION_SLOT.read(c.castDetails)?.cast?.sl ?? 0) /
                      tagged.bonus.perSl
              )
            : 0;

    const ward = wardRoll(target, c.rng, {
        magical: true,
        ranged: true,
        fire: isFireSpell(c.spell, magic, target),
    });

    if (ward?.saved)
        return {
            amount: 0,
            steps: [
                {
                    key: 'ward',
                    value: 0,
                    label: textRef('battleWfrp.damage.steps.ward', {
                        roll: ward.roll,
                        ward: ward.threshold,
                    }),
                    side: 'target',
                },
            ],
            totalLabel,
        };

    const cast = ACTION_SLOT.read(c.castDetails)?.cast;

    const split = editionOf(c.rules).hitLocationModel === 'side';

    const spot = magic.missile && cast ? hitLocation(cast.roll, split) : 'body';

    const location = asLocation(spot);

    const ignored = ignoredOf(magic, castVariantOf(c.spell.definition.effects));

    const stats = participantStats(target);

    const base = computeWfrpDamage({
        weapon: c.amount,
        sb: 0,
        netSl: 0,
        tb: ignored.tb ? 0 : (stats?.tb ?? 0) + soakBonus,
        ap: ignored.ap
            ? 0
            : Math.max(
                  ignored.metal
                      ? nonMetalApAt(stats, location)
                      : apAt(stats, location),
                  grantedApAt(target, location)
              ),
        extra: taggedBonus ? [{ key: 'tagged', value: taggedBonus }] : [],
    });

    const steps = base.steps
        .filter((s) => s.key === 'weapon' || s.value !== 0)
        .map((s) => step(s.key === 'weapon' ? 'spell' : s.key, s.value));

    const raw = base.steps.reduce((sum, s) => sum + s.value, 0);

    if (base.total !== raw) steps.push(step('minimum', base.total - raw));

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

    if (crit?.bonusDamage) steps.push(step('crit', crit.bonusDamage));

    const edition = editionOf(c.rules);

    const amount = base.total + (crit?.bonusDamage ?? 0);

    const fire = amount > 0 && isFireSpell(c.spell, magic, target);

    const attackerUpdate = channelGainUpdate(c.spell, amount);

    return {
        amount,
        steps,
        totalLabel,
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
