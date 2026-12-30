import { railWrapper } from '@/app/(app)/rail-frame';
import { AccountShell } from '@/components/layout/account/AccountShell';
import { hasDmRole } from '@/lib/server/campaigns/pages/has-dm-role';

/** The account shell, inside the rail of the last campaign when there is one */
export async function accountFrame(
    userId: string | undefined,
    children: React.ReactNode
) {
    const [dmTools, withRail] = await Promise.all([
        userId ? hasDmRole(userId) : false,
        railWrapper(userId),
    ]);

    return withRail(<AccountShell dmTools={dmTools}>{children}</AccountShell>);
}
