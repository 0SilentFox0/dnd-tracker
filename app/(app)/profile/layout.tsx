import { AccountShell } from '@/components/layout/account/AccountShell';
import { CampaignRailFrame } from '@/components/layout/CampaignRailFrame';
import { getAccountSeed } from '@/lib/auth';
import { AccountSeedProvider } from '@/lib/hooks/auth';
import { LocaleScope } from '@/lib/i18n/scopes/locale-scope';
import { hasDmRole } from '@/lib/server/campaigns/pages/has-dm-role';
import { readLastCampaignRail } from '@/lib/server/campaigns/rail';

export default async function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    const seed = await getAccountSeed();

    const [dmTools, lastRail] = seed
        ? await Promise.all([
              hasDmRole(seed.user.id),
              readLastCampaignRail(seed.user.id),
          ])
        : [false, null];

    const shell = <AccountShell dmTools={dmTools}>{children}</AccountShell>;

    return (
        <LocaleScope
            namespaces={[
                'common',
                'gameTerms',
                'validation',
                'auth',
                'onboarding',
                'whatsNew',
            ]}
        >
            <AccountSeedProvider value={seed}>
                {lastRail ? (
                    <CampaignRailFrame {...lastRail}>{shell}</CampaignRailFrame>
                ) : (
                    shell
                )}
            </AccountSeedProvider>
        </LocaleScope>
    );
}
