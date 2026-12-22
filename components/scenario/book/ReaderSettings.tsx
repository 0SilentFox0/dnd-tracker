'use client';

import { useTranslations } from 'next-intl';
import { Type } from 'lucide-react';

import { HudButton, HudSegmented } from '@/components/hud';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { READER_SIZES, useReaderPrefs } from '@/lib/hooks/scenario';

type Theme = 'light' | 'dark';

export function ReaderSettings({
    dark,
    onThemeChange,
}: {
    dark: boolean;
    onThemeChange: (theme: Theme) => void;
}) {
    const t = useTranslations('scenarioDesk.reader');

    const prefs = useReaderPrefs();

    return (
        <Popover>
            <PopoverTrigger asChild>
                <HudButton
                    type="button"
                    className="toggle"
                    aria-label={t('title')}
                >
                    <Type className="size-4" />
                </HudButton>
            </PopoverTrigger>
            <PopoverContent align="end" className="sd-reader">
                <div>
                    <div className="sd-reader-label">{t('size')}</div>
                    <HudSegmented
                        id="reader-size"
                        label={t('size')}
                        value={prefs.size}
                        onValueChange={prefs.setSize}
                        options={READER_SIZES.map((s) => ({
                            value: s,
                            label: t(`sizes.${s}`),
                        }))}
                    />
                </div>
                <div>
                    <div className="sd-reader-label">{t('notes')}</div>
                    <HudSegmented
                        id="reader-notes"
                        label={t('notes')}
                        value={prefs.notes ? 'on' : 'off'}
                        onValueChange={(v) => prefs.setNotes(v === 'on')}
                        options={[
                            { value: 'on', label: t('on') },
                            { value: 'off', label: t('off') },
                        ]}
                    />
                </div>
                <div>
                    <div className="sd-reader-label">{t('theme')}</div>
                    <HudSegmented
                        id="reader-theme"
                        label={t('theme')}
                        value={dark ? 'dark' : 'light'}
                        onValueChange={onThemeChange}
                        options={[
                            { value: 'light', label: t('light') },
                            { value: 'dark', label: t('dark') },
                        ]}
                    />
                </div>
            </PopoverContent>
        </Popover>
    );
}
