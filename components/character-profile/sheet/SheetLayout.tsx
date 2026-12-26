'use client';

import { type ReactNode, type Ref, useEffect, useRef } from 'react';

import {
    type ProfileTab,
    type ProfileTabId,
    ProfileTabs,
} from '../tabs/ProfileTabs';
import { SheetAbilities } from './SheetAbilities';
import { SheetFrame } from './SheetFrame';
import { SheetHud } from './SheetHud';
import { SheetRollProvider } from './SheetRollProvider';
import { SheetTopBar } from './SheetTopBar';

import {
    CompactHero,
    SheetIdentityPanel,
} from '@/components/character-profile/sheet/identity/SheetIdentityPanel';

interface SheetLayoutProps {
    heroRef: Ref<HTMLElement>;
    identity: {
        badge?: ReactNode;
        actions?: ReactNode;
    };
    tabs: {
        items: ProfileTab[];
        value: ProfileTabId;
        onChange: (id: ProfileTabId) => void;
    };
    scrolledPast: boolean;
    children?: ReactNode;
}

export function SheetLayout({
    heroRef,
    identity,
    tabs,
    scrolledPast,
    children,
}: SheetLayoutProps) {
    const value = tabs.items.some((x) => x.id === tabs.value)
        ? tabs.value
        : 'stats';

    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const host = root.current;

        const header = document.querySelector<HTMLElement>('header.sticky');

        if (!host || !header) return;

        const sync = () =>
            host.style.setProperty(
                '--shell-header-h',
                `${header.getBoundingClientRect().height}px`
            );

        sync();

        const observer = new ResizeObserver(sync);

        observer.observe(header);

        return () => {
            observer.disconnect();
            host.style.removeProperty('--shell-header-h');
        };
    }, []);

    return (
        <SheetRollProvider>
            <div
                ref={root}
                className="sheet-root relative mx-auto my-4 flex w-full flex-col rounded-xl border border-hud-line bg-hud-page/60 p-2.5 [--sheet-actions-h:0px]"
            >
                <SheetFrame />
                <SheetTopBar actions={identity.actions} />
                <SheetIdentityPanel
                    ref={heroRef}
                    badge={identity.badge}
                    body={
                        <>
                            <div className="empty:hidden">{children}</div>
                            <SheetAbilities />
                            <ProfileTabs
                                variant="sheet"
                                value={value}
                                onValueChange={tabs.onChange}
                                tabs={tabs.items}
                                header={
                                    scrolledPast ? (
                                        <div className="lg:hidden">
                                            <CompactHero />
                                        </div>
                                    ) : null
                                }
                            />
                        </>
                    }
                >
                    <SheetHud />
                </SheetIdentityPanel>
            </div>
        </SheetRollProvider>
    );
}
