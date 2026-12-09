'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { SheetSituations } from '@/systems/wfrp/hooks';

export function SituationPicker({ entries, isOn, toggle }: SheetSituations) {
    const t = useTranslations('wfrpAdvancement.sheetRoll.situations');

    const tg = useTranslator('abilityRegistry');

    const uid = useId();

    return (
        <div className="space-y-1" role="group" aria-label={t('title')}>
            <div className="hud-label">{t('title')}</div>
            {entries.map((e, i) => {
                const id = `${uid}-${i}`;

                return (
                    <div key={id} className="flex items-center gap-2">
                        <Checkbox
                            id={id}
                            checked={isOn(e.when)}
                            onCheckedChange={(v) => toggle(e.when, v === true)}
                        />
                        <Label htmlFor={id} variant="plain" className="text-sm">
                            {t('entry', {
                                source: e.source,
                                situation: tg(`summary.effects.wfrpSituations.${e.when}`),
                            })}
                        </Label>
                    </div>
                );
            })}
        </div>
    );
}
