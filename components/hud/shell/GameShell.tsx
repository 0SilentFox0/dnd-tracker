'use client';

import { type ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronRight } from 'lucide-react';

import { HudShellHeader } from '@/components/hud/shell/HudShellHeader';

export interface GameShellNavItem {
    id: string;
    label: string;
    href: string;
}

export function HudGameShell({
    items,
    activeId,
    header,
    actions,
    menuActions,
    fit,
    children,
}: {
    items: GameShellNavItem[];
    activeId: string;
    header: { title: string; breadcrumbRootLabel?: string };
    actions: ReactNode;
    menuActions?: ReactNode;
    fit?: boolean;
    children: ReactNode;
}) {
    const t = useTranslations('common.gameNavigation');

    const activeItem = items.find((item) => item.id === activeId);

    const content = (
        <>
            <HudShellHeader
                menu={
                    menuActions
                        ? {
                              label: t('openMenu'),
                              className: 'sm:hidden',
                              content: (
                                  <div className="flex gap-2 [&_button]:size-10">
                                      {menuActions}
                                  </div>
                              ),
                          }
                        : undefined
                }
                breadcrumb={
                    <nav
                        aria-label={t('breadcrumb')}
                        className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-sm"
                    >
                        <Link
                            href="/campaigns"
                            className="shrink-0 text-hud-muted hover:text-hud-ink"
                        >
                            {header.breadcrumbRootLabel ?? t('campaigns')}
                        </Link>
                        {activeId !== 'campaigns' && (
                            <>
                                <ChevronRight
                                    aria-hidden
                                    className="size-3 shrink-0 text-hud-faint-deco"
                                />
                                <span
                                    aria-current="page"
                                    className="truncate font-medium text-hud-ink"
                                >
                                    {activeItem?.label ?? header.title}
                                </span>
                            </>
                        )}
                    </nav>
                }
                actions={actions}
            />
            {children}
        </>
    );

    return fit ? <div data-shell-fit>{content}</div> : content;
}
