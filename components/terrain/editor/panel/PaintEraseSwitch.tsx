'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { Eraser, Paintbrush } from 'lucide-react';

import { HudSegmented } from '@/components/hud';

interface PaintEraseSwitchProps {
    erasing: boolean;
    onChange(erasing: boolean): void;
}

export function PaintEraseSwitch({ erasing, onChange }: PaintEraseSwitchProps) {
    const t = useTranslations('terrain.editor.paintErase');

    const id = useId();

    return (
        <div className="flex flex-col gap-1">
            <HudSegmented
                id={id}
                label={t('label')}
                value={erasing ? 'erase' : 'paint'}
                onValueChange={(v) => onChange(v === 'erase')}
                options={[
                    { value: 'paint', label: t('paint'), icon: <Paintbrush className="size-4" aria-hidden /> },
                    { value: 'erase', label: t('erase'), icon: <Eraser className="size-4" aria-hidden /> },
                ]}
            />
            <p className="text-xs text-hud-muted">{t('altHint')}</p>
        </div>
    );
}
