'use client';

import { useTranslations } from 'next-intl';
import { BookOpen, RotateCcw, UserRound } from 'lucide-react';

import { SWITCH_ON } from './switch-on';

import { HUD_FRAME_PANEL, HudButton } from '@/components/hud';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export function PlayerEyesSwitch({
    checked,
    onCheckedChange,
    thin = false,
}: {
    checked: boolean;
    onCheckedChange(on: boolean): void;
    /** one line, for the row under the stage in preview */
    thin?: boolean;
}) {
    const t = useTranslations('battleInterface');

    return (
        <Label
            variant="plain"
            title={t('editor.playerEyesHint')}
            className={cn(
                'ds-panel flex cursor-pointer items-center gap-3 px-3',
                thin ? 'py-1' : 'py-2'
            )}
        >
            <UserRound className="size-5 text-hud-muted" aria-hidden />
            <span className="min-w-0">
                <span className="block text-sm font-semibold text-hud-ink">
                    {t('editor.playerEyes')}
                </span>
                {!thin && (
                    <span className="block text-xs text-hud-muted">
                        {t('editor.playerEyesHint')}
                    </span>
                )}
            </span>
            <Switch
                aria-label={t('editor.playerEyes')}
                checked={checked}
                onCheckedChange={onCheckedChange}
                className={SWITCH_ON}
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
        <footer
            className={cn(
                HUD_FRAME_PANEL,
                'ie-footer flex items-center gap-4 px-4 py-2'
            )}
        >
            <div className="flex min-w-0 flex-1 items-center gap-3">
                <BookOpen
                    className="size-6 shrink-0 text-hud-accent-fg"
                    aria-hidden
                />
                <div className="min-w-0 text-sm">
                    <p className="hud-sc text-hud-accent-fg">
                        {t('editor.tipTitle')}
                    </p>
                    <p
                        className="line-clamp-2 text-hud-muted"
                        title={t('editor.tip')}
                    >
                        {t('editor.tip')}
                    </p>
                </div>
            </div>
            <span
                className="w-px self-stretch bg-hud-faint-deco"
                aria-hidden
            />
            <HudButton
                aria-label={t('editor.reset')}
                disabled={reset.disabled}
                onClick={reset.run}
                className="flex shrink-0 items-center gap-3 rounded-lg border border-hud-line px-3 py-1.5 text-left"
            >
                <span className="flex size-9 items-center justify-center rounded-full border border-hud-accent text-hud-accent-fg">
                    <RotateCcw className="size-4" aria-hidden />
                </span>
                <span>
                    <span className="block text-sm font-semibold text-hud-ink">
                        {t('editor.reset')}
                    </span>
                    <span className="block text-xs text-hud-muted">
                        {t('editor.resetHint')}
                    </span>
                </span>
            </HudButton>
            <PlayerEyesSwitch {...eyes} />
        </footer>
    );
}
