'use client';

import { useTranslations } from 'next-intl';
import { Maximize2, Minimize2, Moon, Sun } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { ReaderSettings } from '@/components/scenario/book/ReaderSettings';

export function BannerTools({
    reader,
    theme,
    focus,
}: {
    reader: boolean;
    theme: { dark: boolean; onChange: (theme: 'light' | 'dark') => void };
    focus: { on: boolean; toggle: () => void };
}) {
    const t = useTranslations('scenario.pageBody');

    const td = useTranslations('scenarioDesk');

    const { dark } = theme;

    return (
        <>
            {reader && (
                <ReaderSettings dark={dark} onThemeChange={theme.onChange} />
            )}
            <HudButton
                type="button"
                className="toggle"
                aria-label={dark ? t('lightTheme') : t('darkTheme')}
                onClick={() => theme.onChange(dark ? 'light' : 'dark')}
            >
                {dark ? (
                    <Sun className="size-4" aria-hidden />
                ) : (
                    <Moon className="size-4" aria-hidden />
                )}
            </HudButton>
            <HudButton
                type="button"
                className="toggle"
                aria-label={td('focus.on')}
                aria-pressed={focus.on}
                onClick={focus.toggle}
            >
                {focus.on ? (
                    <Minimize2 className="size-4" aria-hidden />
                ) : (
                    <Maximize2 className="size-4" aria-hidden />
                )}
            </HudButton>
        </>
    );
}
