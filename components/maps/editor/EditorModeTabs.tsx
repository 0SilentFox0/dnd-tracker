'use client';

import { useTranslations } from 'next-intl';

import { MODE_LABEL_KEY } from './editor-icons';

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { EditorMode } from '@/lib/hooks/battle-maps';

const TRIGGER = 'h-9 flex-1 gap-1.5';

export function EditorModeTabs({
    mode,
    modes,
    dirty,
    onSelect,
}: {
    mode: EditorMode;
    modes: EditorMode[];
    dirty: Partial<Record<EditorMode, boolean>>;
    onSelect: (mode: EditorMode) => void;
}) {
    const t = useTranslations('maps.editor');

    return (
        <Tabs
            value={mode}
            onValueChange={(value) => onSelect(value as EditorMode)}
        >
            <TabsList
                aria-label={t('modes.label')}
                className="flex w-full gap-1 rounded-lg p-0"
            >
                {modes.map((id) => (
                    <TabsTrigger
                        key={id}
                        value={id}
                        className={TRIGGER}
                        aria-controls={undefined}
                    >
                        {t(MODE_LABEL_KEY[id])}
                        {dirty[id] && (
                            <>
                                <span
                                    aria-hidden="true"
                                    className="h-1.5 w-1.5 rounded-full bg-hud-accent"
                                />
                                <span className="sr-only">
                                    {t('modes.unsaved')}
                                </span>
                            </>
                        )}
                    </TabsTrigger>
                ))}
            </TabsList>
        </Tabs>
    );
}
