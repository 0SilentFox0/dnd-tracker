import 'server-only';
import { revokeUserApiTokens } from '@/lib/ai/mcp/api-tokens';
import { prisma } from '@/lib/db';
import { terminateUserSockets } from '@/lib/server/pusher/terminate-user';
import { createAdminClient } from '@/lib/supabase/admin';

export class AdminAuthUnavailableError extends Error {
    constructor() {
        super('ADMIN_AUTH_UNAVAILABLE');
        this.name = 'AdminAuthUnavailableError';
    }
}

type AuthAdminClient = Pick<
    ReturnType<typeof createAdminClient>['auth']['admin'],
    'updateUserById'
>;

type Deps = { client?: { auth: { admin: AuthAdminClient } } };

function resolveClient(deps: Deps) {
    if (deps.client) return deps.client;

    try {
        return createAdminClient();
    } catch {
        throw new AdminAuthUnavailableError();
    }
}

export function assertAuthAdminAvailable(): void {
    resolveClient({});
}

async function setBanDuration(id: string, duration: string, deps: Deps) {
    const { error } = await resolveClient(deps).auth.admin.updateUserById(id, {
        ban_duration: duration,
    });

    if (error) throw new AdminAuthUnavailableError();
}

export async function signOutUser(id: string): Promise<void> {
    const rows = await prisma.$queryRaw<{ ok: boolean }[]>`
        select to_regclass('auth.sessions') is not null as ok`;

    if (rows[0]?.ok !== true) return;

    await prisma.$executeRaw`DELETE FROM auth.sessions WHERE user_id = ${id}::uuid`;
}

async function succeeds(step: string, run: () => Promise<void>) {
    try {
        await run();

        return true;
    } catch (e) {
        console.warn(
            `[admin] ${step} after ban failed`,
            e instanceof Error ? e.name : 'unknown'
        );

        return false;
    }
}

export async function banUser(
    id: string,
    hours: 24 | 168 | 876000,
    deps: Deps = {}
): Promise<{ signedOut: boolean; tokensRevoked: boolean }> {
    await setBanDuration(id, `${hours}h`, deps);

    // they reconnect by themselves, and the pusher auth routes refuse them
    terminateUserSockets(id, { action: 'ban' });

    return {
        signedOut: await succeeds('sign-out', () => signOutUser(id)),
        tokensRevoked: await succeeds('token revocation', () =>
            revokeUserApiTokens(id)
        ),
    };
}

export async function unbanUser(id: string, deps: Deps = {}): Promise<void> {
    await setBanDuration(id, 'none', deps);
}
