'use client';

import type { ReactNode } from 'react';

import '@/components/admin/admin.css';
import '@/components/hud/hud.css';
import { AdminNav } from '@/components/admin/AdminNav';
import { HUD_SURFACE } from '@/components/hud/surface';
import { HudPortalClassProvider } from '@/components/ui/portal-class';
import { cn } from '@/lib/utils';

export function AdminShell({ children }: { children: ReactNode }) {
    return (
        <div
            className={cn(HUD_SURFACE, 'hud-page admin-shell min-h-dvh w-full')}
        >
            <HudPortalClassProvider value={HUD_SURFACE}>
                <AdminNav />
                <main className="animate-in space-y-3 p-3 duration-300 fade-in-0 md:ml-14 md:h-dvh md:overflow-y-auto">
                    {children}
                </main>
            </HudPortalClassProvider>
        </div>
    );
}
