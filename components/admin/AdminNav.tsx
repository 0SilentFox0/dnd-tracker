'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
    Activity,
    ArrowLeft,
    LayoutDashboard,
    type LucideIcon,
    MessageSquareText,
    ShieldAlert,
    Users,
} from 'lucide-react';

import { HudChipTabs } from '@/components/hud/page';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const ITEMS: {
    key: 'overview' | 'users' | 'security' | 'feedback' | 'ops';
    href: string;
    icon: LucideIcon;
}[] = [
    { key: 'overview', href: '/admin', icon: LayoutDashboard },
    { key: 'users', href: '/admin/users', icon: Users },
    { key: 'security', href: '/admin/security', icon: ShieldAlert },
    { key: 'feedback', href: '/admin/feedback', icon: MessageSquareText },
    { key: 'ops', href: '/admin/ops', icon: Activity },
];

const isActive = (pathname: string, href: string) =>
    href === '/admin' ? pathname === href : pathname.startsWith(href);

function RailLink({
    href,
    label,
    icon: Icon,
    active = false,
}: {
    href: string;
    label: string;
    icon: LucideIcon;
    active?: boolean;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Link
                    href={href}
                    aria-label={label}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                        'group relative flex size-10 items-center justify-center rounded-lg text-hud-muted transition-all duration-200 ease-out hover:bg-hud-panel-2 hover:text-hud-ink focus-visible:shadow-none focus-visible:ring-1 focus-visible:ring-hud-accent focus-visible:outline-none',
                        active && 'bg-hud-panel-2 text-hud-accent-fg'
                    )}
                >
                    <span
                        aria-hidden
                        className={cn(
                            'absolute -left-2 h-5 w-0.5 origin-center rounded-full bg-hud-accent transition-transform duration-300 ease-out',
                            active ? 'scale-y-100' : 'scale-y-0'
                        )}
                    />
                    <Icon
                        aria-hidden
                        className="size-5 transition-transform duration-200 ease-out group-hover:scale-110"
                    />
                </Link>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={8}>
                {label}
            </TooltipContent>
        </Tooltip>
    );
}

export function AdminNav() {
    const t = useTranslations('admin');

    const pathname = usePathname();

    return (
        <>
            <div className="px-3 pt-3 md:hidden">
                <HudChipTabs
                    ariaLabel={t('tabs.label')}
                    items={ITEMS.map(({ key, href }) => ({
                        key,
                        href,
                        label: t(`tabs.${key}`),
                        active: isActive(pathname, href),
                    }))}
                />
            </div>
            <aside className="fixed inset-y-0 left-0 z-30 hidden w-14 flex-col items-center gap-1 border-r border-hud-line bg-hud-panel py-3 md:flex">
                <TooltipProvider>
                    <RailLink
                        href="/campaigns"
                        label={t('tabs.back')}
                        icon={ArrowLeft}
                    />
                    <div className="orn my-1 w-8" aria-hidden />
                    <nav
                        aria-label={t('tabs.label')}
                        className="flex flex-col items-center gap-1"
                    >
                        {ITEMS.map(({ key, href, icon }) => (
                            <RailLink
                                key={key}
                                href={href}
                                label={t(`tabs.${key}`)}
                                icon={icon}
                                active={isActive(pathname, href)}
                            />
                        ))}
                    </nav>
                </TooltipProvider>
            </aside>
        </>
    );
}
