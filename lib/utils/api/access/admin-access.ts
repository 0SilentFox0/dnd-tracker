import 'server-only';
import { isPlatformAdmin } from '@/lib/utils/api/access/platform-admin';

export function isAdmin(user: { id: string; email: string | null }): boolean {
    const emails = (process.env.OPS_ADMIN_EMAILS ?? '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

    return (
        (!!user.email && emails.includes(user.email.toLowerCase())) ||
        isPlatformAdmin(user.id)
    );
}
