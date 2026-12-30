'use client';

import { useTranslations } from 'next-intl';
import { Monitor } from 'lucide-react';

import { SelectField } from '@/components/ui/select-field';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';

const SCREENS = [
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
] as const;

export function ScreenSelect<Id extends string>({
    view,
}: {
    view: LayoutEditorOf<Id>['view'];
}) {
    const t = useTranslations('interfaceEditor.editor');

    return (
        <div className="relative">
            <Monitor
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-hud-muted"
                aria-hidden
            />
            <SelectField
                aria-label={t('screen')}
                value={`${view.screen.w}x${view.screen.h}`}
                options={SCREENS.map(([w, h]) => ({
                    value: `${w}x${h}`,
                    label: `${w}×${h}`,
                }))}
                onValueChange={(value) => {
                    const [w, h] = value.split('x').map(Number);

                    view.setScreen({ w, h });
                }}
                triggerClassName="ie-screen w-38 pl-9 data-[size=default]:h-8"
            />
        </div>
    );
}
