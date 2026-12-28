'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, X } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { HelpArticleView } from '@/components/onboarding/HelpArticleView';
import { Button, buttonVariants } from '@/components/ui/button';
import {
    searchWindow,
    useHelpHref,
    useHelpOpen,
    useHelpTexts,
} from '@/lib/hooks/help';
import type { HelpArticleDef } from '@/lib/onboarding/types';

export function HelpSearchArticle({
    article,
    onBack,
}: {
    article: HelpArticleDef;
    onBack: () => void;
}) {
    const t = useTranslations('common.helpSearch');

    const tCommon = useTranslations('common.ui');

    const { t: tHelp } = useHelpTexts(true);

    const href = useHelpOpen(article);

    const pageHref = useHelpHref(article.slug);

    const body = useRef<HTMLDivElement>(null);

    // the field that had focus is gone; arrows should scroll the text and Backspace go back
    useEffect(() => body.current?.focus(), []);

    return (
        <>
            <div className="flex items-center justify-between gap-2 border-b border-hud-rule p-3">
                <Button variant="ghost" size="sm" onClick={onBack}>
                    <ArrowLeft className="size-4" aria-hidden />
                    {t('back')}
                </Button>
                <HudIconButton
                    size="md"
                    tone="muted"
                    aria-label={tCommon('close')}
                    onClick={searchWindow.close}
                    className="rounded-lg"
                >
                    <X className="size-4" aria-hidden />
                </HudIconButton>
            </div>
            <div
                ref={body}
                tabIndex={-1}
                // the global focus ring is an unlayered box-shadow
                className="min-h-0 flex-1 overflow-y-auto p-4 outline-none focus-visible:shadow-none!"
            >
                {tHelp && (
                    <>
                        <h2 className="hud-sc text-2xl leading-tight text-hud-ink">
                            {tHelp(`${article.slug}.title`)}
                        </h2>
                        <p className="mt-1 mb-4 text-sm text-hud-muted">
                            {tHelp(`${article.slug}.summary`)}
                        </p>
                        {/* the search window takes Esc itself, so a zoomed shot could not be closed alone */}
                        <HelpArticleView
                            article={article}
                            t={tHelp}
                            zoomableShots={false}
                        />
                    </>
                )}
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-hud-rule p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <Link
                    href={pageHref}
                    className={buttonVariants({ variant: 'outline' })}
                >
                    {t('fullPage')}
                </Link>
                {href && (
                    <Link href={href} className={buttonVariants()}>
                        {t('openScreen')}
                    </Link>
                )}
            </div>
        </>
    );
}
