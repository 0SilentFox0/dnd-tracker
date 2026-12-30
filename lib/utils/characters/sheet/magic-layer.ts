import { spellLevelRoman } from '@/lib/constants/spells/spells';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { castChoice, isFree } from '@/lib/utils/battle/spell/pay/choice';
import {
    COPY_PREFIX,
    MANA_KEY,
    spellUseKey,
    splitCopy,
} from '@/lib/utils/battle/spell/pay/keys';
import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import { usedOf } from '@/lib/utils/battle/spell/pay/pool-use';
import { castResourceOf, manaLeft } from '@/lib/utils/battle/spell/pay/resource';
import { chargePoolOf } from '@/lib/utils/battle/spell/pay/use-pool';
import { shortageLine, spellPriceTag } from '@/lib/utils/battle/view/magic';
import { outOfBattle } from '@/lib/utils/characters/resources/magic';
import type { Ruleset } from '@/lib/utils/rules';
import { byRank } from '@/lib/utils/rules/magic-layers/ranks';
import { castableOutOfCombat } from '@/lib/utils/spells/model/execution';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';
import type {
    SheetCastOption,
    SheetMagicLayer,
} from '@/types/characters/sheet';
import type { BookSpell } from '@/types/content/spells';
import type { TextRef } from '@/types/text';

export interface MagicSheetInput {
    spells: BookSpell[];
    /** The summary casts nothing */
    casts: boolean;
    translate: (ref: TextRef) => string;
}

function poolOf(
    p: BattleParticipant,
    rules: Ruleset,
    translate: MagicSheetInput['translate']
): SheetMagicLayer['pool'] {
    const left = manaLeft(p);

    if (!left) return undefined;

    const { name, color, view } = rules.magicLayers.mana;

    return {
        key: MANA_KEY,
        name:
            name || translate(textRef('abilityText.derived.defaultMana')),
        color,
        view,
        ...left,
        ...(p.battleData.pools?.[MANA_KEY]?.volatile && { fixed: true }),
    };
}

function copiesOf(
    p: BattleParticipant,
    spells: BookSpell[]
): NonNullable<SheetMagicLayer['copies']> {
    const names = new Map(spells.map((s) => [s.id, s.name]));

    return Object.entries(p.battleData.pools ?? {})
        .flatMap(([key, pool]) => {
            if (!key.startsWith(COPY_PREFIX)) return [];

            const ref = key.slice(COPY_PREFIX.length);

            const { level, spellId } = splitCopy(ref);

            return [
                {
                    key: ref,
                    spellId,
                    name: names.get(spellId) ?? '',
                    level,
                    total: pool.max,
                    left: Math.max(0, pool.max - usedOf(p, key)),
                },
            ];
        })
        .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

function usesOf(
    p: BattleParticipant,
    rules: Ruleset,
    spells: BookSpell[]
): NonNullable<SheetMagicLayer['uses']> {
    return spells.flatMap((spell) => {
        if (spell.level <= 0 || ownPayOf(rules, spell)) return [];

        const pool = chargePoolOf(
            p,
            byRank(rules, rules.magicLayers),
            spell.id,
            spell.level
        );

        const used = usedOf(p, spellUseKey(spell.id));

        return [
            {
                spellId: spell.id,
                name: spell.name,
                left: Math.max(0, pool.max - used),
                uses: pool.max,
            },
        ];
    });
}

function castsOf(
    p: BattleParticipant,
    rules: Ruleset,
    layer: CastLayer,
    { spells, translate }: MagicSheetInput
): SheetMagicLayer['casts'] {
    const caster = outOfBattle(p, rules);

    const resource = castResourceOf(rules, caster, null);

    // where the system pays, its own level picker stays and only health is added
    const system = layer.pay === 'system';

    if (!resource || (system && layer.shortfall !== 'health')) return undefined;

    return Object.fromEntries(
        spells
            .filter(
                (s) =>
                    castableOutOfCombat(s) &&
                    // the base's own payment has no picker of the campaign
                    !ownPayOf(rules, s) &&
                    !isFree(layer, castChoice(rules, s))
            )
            .map((spell) => {
                const offered = (
                    resource.options?.(caster, castChoice(rules, spell)) ?? []
                ).filter((o) => !system || o.key.startsWith('hp:'));

                // these two labels do not say the level
                const levelled = (key: string) =>
                    (layer.pay === 'none' ||
                        layer.pay === 'scale' ||
                        key.startsWith('hp:')) &&
                    offered.filter((o) => o.key.startsWith(key.slice(0, 3)))
                        .length > 1;

                const options: SheetCastOption[] = offered.map((o) => ({
                    key: o.key,
                    label: levelled(o.key)
                        ? `${spellLevelRoman(o.castLevel)} · ${translate(o.label)}`
                        : translate(o.label),
                    ...(o.key.startsWith('hp:') && { health: true }),
                }));

                const gate =
                    !system && !options.some((o) => !o.health)
                        ? resource.canCast(caster, castChoice(rules, spell))
                        : undefined;

                return [
                    spell.id,
                    {
                        options,
                        ...(gate &&
                            !gate.ok &&
                            gate.shortage && {
                                reason: translate(
                                    shortageLine(gate.shortage, rules)
                                ),
                            }),
                    },
                ];
            })
    );
}

function pricesOf(
    p: BattleParticipant,
    rules: Ruleset,
    { spells, translate }: MagicSheetInput
): Record<string, string> {
    return Object.fromEntries(
        spells.flatMap((spell) => {
            const price = spellPriceTag(rules, p, spell);

            return price ? [[spell.id, translate(price as TextRef)]] : [];
        })
    );
}

export function sheetMagic(
    p: BattleParticipant,
    rules: Ruleset,
    input: MagicSheetInput | undefined
): { magicLayer?: SheetMagicLayer } {
    const { layer } = p.spellcasting;

    if (!layer || !input) return {};

    const { spells, translate } = input;

    const pool = layer.pay === 'mana' ? poolOf(p, rules, translate) : undefined;

    const casts = input.casts ? castsOf(p, rules, layer, input) : undefined;

    return {
        magicLayer: {
            pay: layer.pay,
            castTitle: translate(textRef('battleWizards.spell.pay.title')),
            ...(pool && { pool }),
            ...(layer.pay === 'copies' && {
                copies: copiesOf(p, spells),
                capacity: layer.places ?? {},
                ...(layer.raise && { raise: true }),
            }),
            ...(layer.pay === 'charges' && {
                uses: usesOf(p, rules, spells),
            }),
            ...(casts && { casts }),
            // a prepared copy is counted, not priced
            ...(layer.pay !== 'copies' && {
                prices: pricesOf(p, rules, input),
            }),
        },
    };
}
