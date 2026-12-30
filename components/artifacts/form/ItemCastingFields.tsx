'use client';

import { useTranslations } from 'next-intl';

import { CastingParameterFields } from '@/components/artifacts/casting/CastingParameterFields';
import {
    type ItemSpell,
    ItemSpellFields,
    type ItemSpellLimits,
} from '@/components/artifacts/casting/ItemSpellFields';
import { Button } from '@/components/ui/button';
import { useSpellRefs } from '@/lib/hooks/spells';
import type { ItemStats } from '@/lib/utils/items/item-stats';

export function ItemCastingFields({
    campaignId,
    value,
    onChange,
    limits,
}: {
    campaignId: string;
    value: ItemStats;
    onChange: (patch: Partial<ItemStats>) => void;
    limits?: ItemSpellLimits;
}) {
    const t = useTranslations('artifacts.casting');

    const { data: library = [] } = useSpellRefs(campaignId);

    const spells = value.spells ?? [];

    const patchSpell = (index: number, patch: Partial<ItemSpell>) =>
        onChange({
            spells: spells.map((s, i) =>
                i === index ? { ...s, ...patch } : s
            ),
        });

    const addSpell = () => {
        const next = library.find(
            (s) => !spells.some((g) => g.spellId === s.id)
        );

        if (next)
            onChange({
                spells: [
                    ...spells,
                    {
                        spellId: next.id,
                        cost: value.charges || value.consumable ? 1 : 0,
                        castLevel: next.level,
                    },
                ],
            });
    };

    return (
        <div className="space-y-3">
            <CastingParameterFields
                parameter={value.parameter}
                onChange={(parameter) => onChange({ parameter })}
            />
            {spells.map((spell, index) => (
                <ItemSpellFields
                    key={spell.spellId}
                    spell={spell}
                    library={library}
                    limits={limits}
                    onPatch={(patch) => patchSpell(index, patch)}
                    onRemove={() =>
                        onChange({
                            spells: spells.filter((_, i) => i !== index),
                        })
                    }
                />
            ))}
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={library.every((s) =>
                    spells.some((g) => g.spellId === s.id)
                )}
                onClick={addSpell}
            >
                {t('addSpell')}
            </Button>
            {value.consumable && spells.length > 0 && (
                <p className="text-xs text-hud-muted">{t('scrollNote')}</p>
            )}
        </div>
    );
}
