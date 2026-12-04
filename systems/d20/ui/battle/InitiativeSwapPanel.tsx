'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import type { HeroPanelProps } from '@/components/systems/types';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { useInitiativeSwap } from '@/systems/d20/hooks/battle/useInitiativeSwap';

export function InitiativeSwapPanel({ hero }: HeroPanelProps) {
    const t = useTranslations('battleD20.initiativeSwap');

    const swap = useInitiativeSwap(hero);

    const [allyId, setAllyId] = useState('');

    if (!swap.visible) return null;

    if (swap.waitingFor)
        return (
            <p className="text-xs text-hud-muted">
                {t('waiting', { ally: swap.waitingFor.basicInfo.name })}
            </p>
        );

    return (
        <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">{t('title')}</span>
            <SelectField
                aria-label={t('allyAria')}
                triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
                value={allyId}
                placeholder={t('choose')}
                onValueChange={setAllyId}
                options={swap.allies.map((p) => ({
                    value: p.basicInfo.id,
                    label: p.basicInfo.name,
                }))}
            />
            <Button
                size="sm"
                variant="outline"
                disabled={!allyId || swap.isSubmitting}
                onClick={() => swap.ask(allyId)}
            >
                {t('ask')}
            </Button>
        </div>
    );
}
