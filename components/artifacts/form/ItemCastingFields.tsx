'use client';

import { useTranslations } from 'next-intl';

import { CastingParameterFields } from '@/components/artifacts/casting/CastingParameterFields';
import {
    type ItemSpell,
    ItemSpellFields,
} from '@/components/artifacts/casting/ItemSpellFields';
import { Button } from '@/components/ui/button';
import { ITEM_LIMITS } from '@/lib/constants/content/artifacts';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useSpellRefs } from '@/lib/hooks/spells';
import { useSystemLimits } from '@/lib/hooks/systems';
import type { ItemStats } from '@/lib/utils/items/item-stats';
import { limitOf } from '@/lib/utils/rules/systems/limits';

const ITEM_DC = { min: ITEM_LIMITS.dc[0], max: ITEM_LIMITS.dc[1] };

export function ItemCastingFields({
    campaignId,
    value,
    onChange,
}: {
    campaignId: string;
    value: ItemStats;
    onChange: (patch: Partial<ItemStats>) => void;
}) {
    const t = useTranslations('artifacts.casting');

    const rules = useCampaignRules(campaignId).data;

    const systemLimits = useSystemLimits(campaignId);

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
                    limits={{
                        rank: systemLimits.spellRank.max,
                        dc: limitOf(rules, 'dc', ITEM_DC),
                    }}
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
