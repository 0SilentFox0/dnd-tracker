'use client';

import type { ComponentProps } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { PlayerEyesSwitch } from './EditorFooter';

import { Button } from '@/components/ui/button';

/** The one row left under the stage in preview */
export function PreviewExit({
    eyes,
    onExit,
}: {
    eyes: ComponentProps<typeof PlayerEyesSwitch>;
    onExit(): void;
}) {
    const t = useTranslations('battleInterface.editor');

    return (
        <div className="ie-exit">
            <PlayerEyesSwitch {...eyes} thin />
            <Button variant="outline" size="sm" onClick={onExit}>
                <X aria-hidden />
                {t('exitPreview')}
            </Button>
        </div>
    );
}
