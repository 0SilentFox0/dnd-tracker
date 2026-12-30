'use client';

import { useTranslations } from 'next-intl';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { ITEM_LIMITS } from '@/lib/constants/content/artifacts';
import { MAX_SPELL_LEVEL } from '@/lib/constants/spells/spells';
import type { ItemStats } from '@/lib/utils/items/item-stats';

export type ItemSpell = NonNullable<ItemStats['spells']>[number];

const SPELL_NUMBER_FIELDS = ['cost', 'castLevel', 'dc', 'attackBonus'] as const;

export interface ItemSpellLimits {
    rank: number;
    dc: { min: number; max: number };
}

const DEFAULT_ITEM_LIMITS: ItemSpellLimits = {
    rank: MAX_SPELL_LEVEL,
    dc: { min: ITEM_LIMITS.dc[0], max: ITEM_LIMITS.dc[1] },
};

interface ItemSpellFieldsProps {
    limits?: ItemSpellLimits;
    spell: ItemSpell;
    library: readonly { id: string; name: string; level: number }[];
    onPatch: (patch: Partial<ItemSpell>) => void;
    onRemove: () => void;
}

function UpcastFields({
    upcast,
    onChange,
    rank,
}: {
    rank: number;
    upcast: NonNullable<ItemSpell['upcast']>;
    onChange: (upcast: NonNullable<ItemSpell['upcast']>) => void;
}) {
    const t = useTranslations('artifacts.casting');

    return (
        <div className="grid grid-cols-2 gap-2">
            <Label variant="plain" className="text-xs">
                {t('maxLevel')}
                <NumberInput
                    aria-label={t('maxLevelAria')}
                    min={ITEM_LIMITS.upcastMaxLevel[0]}
                    max={Math.max(rank, upcast.maxLevel)}
                    emptyValue={rank}
                    value={upcast.maxLevel}
                    onChange={(maxLevel) =>
                        onChange({
                            maxLevel,
                            extraCost: upcast.extraCost ?? 1,
                        })
                    }
                />
            </Label>
            <Label variant="plain" className="text-xs">
                {t('extraCost')}
                <NumberInput
                    aria-label={t('extraCost')}
                    min={ITEM_LIMITS.upcastExtraCost[0]}
                    max={ITEM_LIMITS.upcastExtraCost[1]}
                    emptyValue={1}
                    value={upcast.extraCost}
                    onChange={(extraCost) =>
                        onChange({
                            maxLevel: upcast.maxLevel ?? rank,
                            extraCost,
                        })
                    }
                />
            </Label>
        </div>
    );
}

export function ItemSpellFields({
    spell,
    library,
    onPatch,
    onRemove,
    limits = DEFAULT_ITEM_LIMITS,
}: ItemSpellFieldsProps) {
    const t = useTranslations('artifacts.casting');

    const missing = library.some((s) => s.id === spell.spellId)
        ? []
        : [{ value: spell.spellId, label: t('spellMissing') }];

    return (
        <fieldset className="space-y-2 rounded-sm border border-hud-line p-2">
            <SelectField
                aria-label={t('spellAria')}
                triggerClassName={HUD_SELECT_TRIGGER_CLASS}
                value={spell.spellId}
                onValueChange={(id) => onPatch({ spellId: id })}
                options={[
                    ...missing,
                    ...library.map((s) => ({
                        value: s.id,
                        label: `${s.name} (${s.level})`,
                    })),
                ]}
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SPELL_NUMBER_FIELDS.map((key) => {
                    const [min, max] =
                        key === 'dc'
                            ? [limits.dc.min, limits.dc.max]
                            : key === 'castLevel'
                              ? [ITEM_LIMITS.castLevel[0], limits.rank]
                              : ITEM_LIMITS[key];

                    const label = t(key);

                    return (
                        <Label variant="plain" key={key} className="text-xs">
                            {label}
                            <Input
                                aria-label={t('numberAria', { label })}
                                type="number"
                                min={min}
                                max={max}
                                value={spell[key] ?? ''}
                                onChange={(e) =>
                                    onPatch({
                                        [key]:
                                            e.target.value === ''
                                                ? undefined
                                                : Number(e.target.value),
                                    })
                                }
                            />
                        </Label>
                    );
                })}
            </div>
            <Label variant="plain" className="flex items-center gap-2 text-xs">
                <Checkbox
                    checked={!!spell.upcast}
                    onCheckedChange={(v) =>
                        onPatch({
                            upcast:
                                v === true
                                    ? {
                                          maxLevel: Math.min(
                                              limits.rank,
                                              (spell.castLevel ?? 0) + 1
                                          ),
                                          extraCost: 1,
                                      }
                                    : undefined,
                        })
                    }
                />
                {t('upcast')}
            </Label>
            {spell.upcast && (
                <UpcastFields
                    rank={limits.rank}
                    upcast={spell.upcast}
                    onChange={(upcast) => onPatch({ upcast })}
                />
            )}
            <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
                {t('removeSpell')}
            </Button>
        </fieldset>
    );
}
