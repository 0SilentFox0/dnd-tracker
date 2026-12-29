'use client';

import { HUD_SURFACE, HudShellHeader } from '@/components/hud';
import { Breadcrumbs } from '@/components/layout/header/Breadcrumbs';
import { HeaderActions } from '@/components/layout/header/HeaderActions';
import { HeaderHomeLink } from '@/components/layout/header/HeaderHomeLink';
import { HudPortalClassProvider } from '@/components/ui/portal-class';

export function Header() {
    return (
        <HudPortalClassProvider value={HUD_SURFACE}>
            <HudShellHeader
                home={<HeaderHomeLink />}
                breadcrumb={<Breadcrumbs />}
                actions={<HeaderActions />}
            />
        </HudPortalClassProvider>
    );
}
