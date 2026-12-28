'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronRight } from 'lucide-react';

import { HelpLink } from '@/components/help/HelpLink';
import { buttonVariants } from '@/components/ui/button';
import { useHelpOpen } from '@/lib/hooks/help';
import type { HelpArticleDef } from '@/lib/onboarding/types';
import { cn } from '@/lib/utils';

export function HelpArticleFooter({
    article,
    related,
}: {
    article: HelpArticleDef;
    related: { slug: string; title: string; icon: ReactNode }[];
}) {
    const t = useTranslations('common.helpSearch');

    const tUi = useTranslations('onboarding.ui');

    const href = useHelpOpen(article);

    if (!href && !related.length) return null;

    return (
        <footer className="help-article mt-11 space-y-9 @4xl:w-2/5">
            {href && (
                <Link
                    href={href}
                    className={cn(buttonVariants(), 'text-shadow-none')}
                >
                    {t('openScreen')}
                </Link>
            )}
            {related.length > 0 && (
                <div className="help-frame help-related">
                    <span aria-hidden className="help-star" />
                    <div className="px-3 pt-3 pb-1 sm:px-4">
                        <h2 className="help-title hud-sc mb-2 text-center text-xl">
                            {tUi('relatedArticles')}
                        </h2>
                        <ul>
                            {related.map(({ slug, title, icon }) => (
                                <li key={slug}>
                                    <HelpLink
                                        href={`/help/${slug}`}
                                        className="ds-interactive flex min-h-11 items-center gap-3.5 px-1.5 py-2.5 text-base text-hud-ink hover:text-hud-accent-fg sm:text-lg"
                                    >
                                        {icon}
                                        <span className="min-w-0 flex-1">
                                            {title}
                                        </span>
                                        <ChevronRight
                                            aria-hidden
                                            className="size-5 shrink-0"
                                        />
                                    </HelpLink>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}
        </footer>
    );
}
