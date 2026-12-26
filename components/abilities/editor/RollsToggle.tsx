'use client';

import { useTranslations } from 'next-intl';

import { useErrorsUnder } from './editor-context';
import { FieldErrors } from './FieldErrors';

import { HudSegmented } from '@/components/hud';
import type { Ability, AnyEffect } from '@/lib/utils/abilities/schema';
import { hasStrikeBack } from '@/lib/utils/abilities/schema/effects/nested-effects';

export function RollsToggle({
    ability,
    path,
    onChange,
}: {
    ability: Ability;
    path: string;
    onChange: (next: Ability) => void;
}) {
    const t = useTranslations('abilities.rolls');

    const errors = useErrorsUnder(`${path}.rolls`);

    const rolled =
        ability.effects.some((e) => (e as AnyEffect).kind === 'check') ||
        hasStrikeBack(ability.effects);

    if (!rolled) return null;

    return (
        <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{t('label')}</p>
            <HudSegmented
                id={`${path}.rolls`}
                label={t('label')}
                value={ability.rolls ?? 'player'}
                options={[
                    { value: 'player', label: t('player') },
                    { value: 'auto', label: t('auto') },
                ]}
                onValueChange={(rolls) => {
                    const { rolls: _r, ...rest } = ability;

                    onChange(
                        rolls === 'auto' ? { ...rest, rolls: 'auto' } : rest
                    );
                }}
            />
            <p className="text-xs text-muted-foreground">{t('hint')}</p>
            <FieldErrors errors={errors} />
        </div>
    );
}
