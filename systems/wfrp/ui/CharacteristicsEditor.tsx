'use client';

import { useTranslations } from 'next-intl';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { SectionBinding } from '@/lib/utils/battle/kit';
import { clamp } from '@/lib/utils/common/clamp';
import { value } from '@/systems/wfrp/rules/characteristics';
import { foldCharacteristics } from '@/systems/wfrp/rules/characteristics/fold';
import {
    CHARACTERISTIC_KEYS,
    type Characteristics,
} from '@/systems/wfrp/rules/characteristics/keys';
import type { WfrpRulesRef } from '@/systems/wfrp/rules/extensions';

export function CharacteristicsEditor({
    binding: { data, set },
    withExtras = true,
    rules,
}: {
    binding: SectionBinding<Characteristics>;
    withExtras?: boolean;
    /** Absent = every group counts in the total */
    rules?: WfrpRulesRef;
}) {
    const t = useTranslations('characters.wfrp');

    const tg = useTranslations('gameTerms.characteristics');

    const current = foldCharacteristics(data, rules);

    const setPer = (
        field: 'base' | 'advances',
        key: (typeof CHARACTERISTIC_KEYS)[number],
        value: number
    ) => set(field, { ...data[field], [key]: value });

    return (
        <div data-slot="characteristics" className="space-y-3">
            <div
                data-slot="characteristic-grid"
                className="grid grid-cols-[1fr_5rem_5rem_3rem] items-center gap-2 text-sm"
            >
                <span data-slot="characteristic-head" />
                <span
                    data-slot="characteristic-head"
                    className="text-xs text-hud-muted"
                >
                    {t('base')}
                </span>
                <span
                    data-slot="characteristic-head"
                    className="text-xs text-hud-muted"
                >
                    {t('advances')}
                </span>
                <span
                    data-slot="characteristic-head"
                    className="text-xs text-hud-muted"
                >
                    {t('total')}
                </span>
                {CHARACTERISTIC_KEYS.map((key) => (
                    <div
                        key={key}
                        data-slot="characteristic-card"
                        data-base={t('base')}
                        data-advances={t('advances')}
                        className="contents"
                    >
                        <Label htmlFor={`char-base-${key}`}>
                            {tg(`${key}.label`)}
                        </Label>
                        <BoundedNumberInput
                            id={`char-base-${key}`}
                            min={1}
                            max={100}
                            value={data.base[key]}
                            onCommit={(v) => setPer('base', key, v)}
                        />
                        <BoundedNumberInput
                            id={`char-adv-${key}`}
                            aria-label={`${tg(`${key}.label`)}: ${t('advances')}`}
                            min={0}
                            max={100}
                            value={data.advances[key]}
                            onCommit={(v) => setPer('advances', key, v)}
                        />
                        <span
                            data-slot="characteristic-total"
                            className="tabular-nums"
                        >
                            {value(current, key)}
                        </span>
                    </div>
                ))}
            </div>
            {withExtras && <ExtraFields binding={{ data, set }} />}
        </div>
    );
}

function ExtraFields({
    binding: { data, set },
}: {
    binding: SectionBinding<Characteristics>;
}) {
    const t = useTranslations('characters.wfrp');

    return (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="min-w-0">
                <Label htmlFor="char-move" className="text-xs">
                    {t('move')}
                </Label>
                <BoundedNumberInput
                    id="char-move"
                    min={1}
                    max={12}
                    value={data.move}
                    onCommit={(v) => set('move', v)}
                />
            </div>
            <div className="min-w-0">
                <Label htmlFor="char-fate" className="text-xs">
                    {t('fate')}
                </Label>
                <BoundedNumberInput
                    id="char-fate"
                    min={0}
                    max={9}
                    value={data.fate}
                    onCommit={(v) => set('fate', v)}
                />
            </div>
            <div className="min-w-0">
                <Label htmlFor="char-fortune" className="text-xs">
                    {t('fortuneMax')}
                </Label>
                <Input
                    id="char-fortune"
                    type="number"
                    min={0}
                    max={9}
                    placeholder={String(data.fate)}
                    value={data.fortune ?? ''}
                    onChange={(e) =>
                        set(
                            'fortune',
                            e.target.value === ''
                                ? undefined
                                : clamp(
                                      Math.trunc(Number(e.target.value)),
                                      0,
                                      9
                                  )
                        )
                    }
                />
            </div>
            <div className="min-w-0">
                <Label htmlFor="char-extra-wounds" className="text-xs">
                    {t('extraWounds')}
                </Label>
                <BoundedNumberInput
                    id="char-extra-wounds"
                    min={0}
                    max={3}
                    value={data.extraWounds}
                    onCommit={(v) => set('extraWounds', v)}
                />
            </div>
        </div>
    );
}
