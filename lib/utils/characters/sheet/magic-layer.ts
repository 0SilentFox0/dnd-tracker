import { spellLevelRoman } from '@/lib/constants/spells/spells';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { usePool } from '@/lib/utils/battle/spell/pay/build';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import { copyKey, MANA_KEY, spellUseKey } from '@/lib/utils/battle/spell/pay/keys';
import { usedOf } from '@/lib/utils/battle/spell/pay/pool-use';
import { castResourceOf, manaLeft } from '@/lib/utils/battle/spell/pay/resource';
import { outOfBattle } from '@/lib/utils/characters/resources/magic';
import type { Ruleset } from '@/lib/utils/rules';
import { payingScale } from '@/lib/utils/rules/magic-layers/paying-scale';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { CastShortage } from '@/lib/utils/rules/systems/types';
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

const COPY_PREFIX = copyKey(0, '').slice(0, -'0:'.length);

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

            const [level, ...tail] = key.slice(COPY_PREFIX.length).split(':');

            const spellId = tail.join(':');

            return [
                {
                    key: `${level}:${spellId}`,
                    spellId,
                    name: names.get(spellId) ?? '',
                    level: Number(level),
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
        if (spell.level <= 0) return [];

        // not a hook, the name of the contract only looks like one
         
        const key = spellUseKey(spell.id);

        const pool =
            p.battleData.pools?.[key] ??
             
            usePool(rules.magicLayers, spell.level);

        return [
            {
                spellId: spell.id,
                name: spell.name,
                left: Math.max(0, pool.max - usedOf(p, key)),
                uses: pool.max,
            },
        ];
    });
}

/** The reason never names a scale: it may be hidden from players */
function reasonOf(
    shortage: CastShortage,
    rules: Ruleset,
    translate: MagicSheetInput['translate']
): string {
    const { unit, need, have } = shortage;

    if (unit === 'copy')
        return translate(textRef('battleWizards.spell.pay.noCopy'));

    if (unit === 'charge')
        return translate(textRef('battleWizards.spell.pay.noCharges'));

    if (unit === 'scale') {
        const paying = payingScale(rules);

        if (!paying)
            return translate(textRef('battleWizards.spell.pay.noScale'));

        const label = scaleLabel(paying.scale);

        return translate(
            textRef('battleWizards.spell.pay.scaleLimit', {
                name: typeof label === 'string' ? label : translate(label),
            })
        );
    }

    const named = unit === 'mana' ? rules.magicLayers.mana.name : '';

    return translate(
        textRef('battleWizards.spell.pay.notEnough', {
            unit: named || textRef(`errors.castUnit.${unit}`),
            need,
            have,
        })
    );
}

function castsOf(
    p: BattleParticipant,
    rules: Ruleset,
    layer: CastLayer,
    { spells, translate }: MagicSheetInput
): SheetMagicLayer['casts'] {
    const caster = outOfBattle(p, rules);

    const resource = castResourceOf(rules, caster);

    // where the system pays, its own level picker stays and only health is added
    const system = layer.pay === 'system';

    if (!resource || (system && layer.shortfall !== 'health')) return undefined;

    return Object.fromEntries(
        spells
            .filter((s) => s.level > 0 && castableOutOfCombat(s))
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
                                reason: reasonOf(
                                    gate.shortage,
                                    rules,
                                    translate
                                ),
                            }),
                    },
                ];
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
        },
    };
}
