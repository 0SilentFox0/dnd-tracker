import { ExtendLocaleScope } from './extend-locale-scope';
import {
    roleNamespaces,
    type RoleOf,
    type RoleScopeRoute,
} from './route-scopes';

import { systemOfCampaign } from '@/lib/server/systems/campaign-system';

export async function RoleScope<R extends RoleScopeRoute>({
    route,
    role,
    campaignId,
    children,
}: {
    route: R;
    role: RoleOf<R>;
    campaignId: string;
    children: React.ReactNode;
}) {
    const system = await systemOfCampaign(campaignId);

    const namespaces = roleNamespaces(route, role, system);

    return namespaces.length ? (
        <ExtendLocaleScope namespaces={namespaces}>
            {children}
        </ExtendLocaleScope>
    ) : (
        <>{children}</>
    );
}
