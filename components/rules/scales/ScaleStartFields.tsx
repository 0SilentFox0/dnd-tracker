'use client';

import { useTranslations } from 'next-intl';

import { LabeledNumberInput } from '@/components/ui/labeled-input';
import { useText } from '@/lib/i18n/react/use-text';
import { legacyStart } from '@/lib/utils/abilities/build/scales';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import {
    getAtPath,
    omitAtPath,
    setAtPath,
} from '@/lib/utils/rules/systems/columns/stored-columns';

/** The own starting values of a hero or creature, kept in `characteristics.ext.scales` */
export function ScaleStartFields<T extends Record<string, unknown>>({
    scales: all,
    who,
    characteristics,
    onChange,
}: {
    /** The campaign scales, from whoever already holds the rules */
    scales: readonly Scale[];
    who: 'heroes' | 'units';
    characteristics: T | undefined;
    onChange: (next: T) => void;
}) {
    const t = useTranslations('gameTerms.scaleStart');

    const text = useText();

    const scales = all.filter(
        (s) => s.enabled && (s.appliesTo === 'all' || s.appliesTo === who)
    );

    if (scales.length === 0) return null;

    const write = (id: string, value: number | undefined) => {
        const path = ['ext', 'scales', id];

        onChange(
            (value === undefined
                ? omitAtPath(characteristics ?? {}, path)
                : setAtPath(characteristics, path, value)) as T
        );
    };

    return (
        <fieldset className="col-span-full space-y-2">
            <legend className="hud-label">{t('title')}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {scales.map((scale) => {
                    const stored =
                        getAtPath(characteristics, [
                            'ext',
                            'scales',
                            scale.id,
                        ]) ?? legacyStart(characteristics, scale.ready);

                    return (
                        <LabeledNumberInput
                            key={scale.id}
                            id={`scale-start-${scale.id}`}
                            label={text(scaleLabel(scale))}
                            description={t(
                                who === 'heroes' ? 'heroHint' : 'creatureHint',
                                { start: scale.start }
                            )}
                            min={scale.min}
                            max={scale.max}
                            placeholder={String(scale.start)}
                            value={
                                typeof stored === 'number' ? stored : undefined
                            }
                            onChange={(value) => write(scale.id, value)}
                            containerClassName="min-w-0"
                        />
                    );
                })}
            </div>
        </fieldset>
    );
}
