'use client';

import { useTranslations } from 'next-intl';
import { BookOpen, RotateCcw, UserRound } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export function PlayerEyesSwitch({
    checked,
    onCheckedChange,
}: {
    checked: boolean;
    onCheckedChange(on: boolean): void;
}) {
    const t = useTranslations('battleInterface');

    return (
        <Label
            variant="plain"
            title={t('editor.playerEyesHint')}
            className="ds-panel flex cursor-pointer items-center gap-3 px-3 py-2"
        >
            <UserRound className="size-5 text-hud-muted" aria-hidden />
            <span className="min-w-0">
                <span className="block text-sm font-semibold text-hud-ink max-[1439px]:sr-only">
                    {t('editor.playerEyes')}
                </span>
                <span className="block text-xs text-hud-muted max-[1439px]:sr-only">
                    {t('editor.playerEyesHint')}
                </span>
            </span>
            <Switch
                aria-label={t('editor.playerEyes')}
                checked={checked}
                onCheckedChange={onCheckedChange}
                className="data-[state=checked]:border-hud-move data-[state=checked]:bg-hud-move"
            />
        </Label>
    );
}

export function EditorFooter({
    reset,
    eyes,
}: {
    reset: { disabled: boolean; run(): void };
    eyes: { checked: boolean; onCheckedChange(on: boolean): void };
}) {
    const t = useTranslations('battleInterface');

    return (
        <footer className="ie-footer flex items-center gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-3 max-[1439px]:invisible">
                <BookOpen
                    className="size-6 shrink-0 text-hud-accent-fg"
                    aria-hidden
                />
                <div className="min-w-0 text-sm">
                    <p className="hud-sc text-hud-accent-fg">
                        {t('editor.tipTitle')}
                    </p>
                    <p className="text-hud-muted">{t('editor.tip')}</p>
                </div>
            </div>
            <Button
                variant="outline"
                size="lg"
                title={t('editor.resetHint')}
                aria-label={t('editor.reset')}
                disabled={reset.disabled}
                onClick={reset.run}
            >
                <RotateCcw aria-hidden />
                <span className="max-[1439px]:hidden">{t('editor.reset')}</span>
            </Button>
            <PlayerEyesSwitch {...eyes} />
        </footer>
    );
}
