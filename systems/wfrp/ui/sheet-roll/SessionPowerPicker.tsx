'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { Checkbox } from '@/components/ui/checkbox';
import { DISABLED_CLASS } from '@/components/ui/disabled';
import { Label } from '@/components/ui/label';
import type { SheetSessionPowers } from '@/systems/wfrp/hooks';

export function SessionPowerPicker({ entries, isOn, toggle }: SheetSessionPowers) {
    const t = useTranslations('wfrpAdvancement.sheetRoll.powers');

    const uid = useId();

    return (
        <div className="space-y-1" role="group" aria-label={t('title')}>
            <div className="hud-label">{t('title')}</div>
            {entries.map((e) => {
                const id = `${uid}-${e.key}`;

                return (
                    <div key={e.key} className="flex items-center gap-2">
                        <Checkbox
                            id={id}
                            checked={isOn(e.key)}
                            disabled={e.used}
                            onCheckedChange={(v) => toggle(e.key, v === true)}
                        />
                        <Label
                            htmlFor={id}
                            variant="plain"
                            className={`text-sm ${e.used ? DISABLED_CLASS : ''}`}
                        >
                            {t('entry', {
                                source: e.source,
                                power: t(`kind.${e.power}`),
                            })}
                            {e.used && (
                                <span className="text-hud-muted">
                                    {' '}
                                    · {t('spent')}
                                </span>
                            )}
                        </Label>
                    </div>
                );
            })}
        </div>
    );
}
