'use client';

import { Lightbulb, X } from 'lucide-react';

import { HelpLink } from '@/components/help/HelpLink';
import { Button } from '@/components/ui/button';
import { useHydrated } from '@/lib/hooks/common';
import {
    useMarkPlayerSheetSeen,
    useOnboardingHint,
} from '@/lib/hooks/onboarding';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { HINTS } from '@/lib/onboarding/hints';
import { cn } from '@/lib/utils';

export function OnboardingHint({
    id,
    className,
    texts,
}: {
    id: string;
    className?: string;
    /** For a hint with `textsAt` */
    texts?: { title: string; body: string };
}) {
    const t = useTranslator('onboarding');

    const { visible, dismiss } = useOnboardingHint(id);

    const hydrated = useHydrated();

    const hint = HINTS[id];

    // flags may already be cached on the client (soft navigation, back) while the server HTML has no hint
    if (!hint || !visible || !hydrated) return null;

    return (
        <aside
            className={cn(
                'flex items-start gap-3 rounded-lg border border-hud-rule bg-hud-panel p-3 text-sm',
                className
            )}
        >
            <Lightbulb
                className="mt-0.5 size-4 shrink-0 text-hud-muted"
                aria-hidden
            />
            <div className="min-w-0 flex-1">
                <p className="font-medium text-hud-ink">
                    {texts?.title ?? t(`hints.${id}.title`)}
                </p>
                <p className="text-hud-muted">
                    {texts?.body ?? t(`hints.${id}.body`)}
                </p>
                {hint.helpSlug && (
                    <HelpLink
                        href={`/help/${hint.helpSlug}`}
                        className="text-hud-accent-fg hover:underline"
                    >
                        {t('ui.learnMore')}
                    </HelpLink>
                )}
            </div>
            <Button
                variant="ghost"
                size="icon"
                className="size-7 shrink-0"
                onClick={dismiss}
                aria-label={t('ui.closeHint')}
            >
                <X className="size-4" />
            </Button>
        </aside>
    );
}

/** Owner of an approved hero: the hint plus the «sheet seen» step of the player checklist. */
export function PlayerSheetHint({ className }: { className?: string }) {
    useMarkPlayerSheetSeen();

    return <OnboardingHint id="player.character" className={className} />;
}
