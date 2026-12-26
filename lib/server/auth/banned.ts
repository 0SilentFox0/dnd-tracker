import 'server-only';
import { prisma } from '@/lib/db';

/** A ban does not expire the access token, which is verified locally: live connections ask the database */
export async function isUserBanned(userId: string): Promise<boolean> {
    const rows = await prisma.$queryRaw<{ ok: boolean }[]>`
        select to_regclass('auth.users') is not null as ok`;

    if (rows[0]?.ok !== true) return false;

    const found = await prisma.$queryRaw<{ banned: boolean | null }[]>`
        select banned_until > now() as banned
        from auth.users where id = ${userId}::uuid`;

    return found[0]?.banned === true;
}
