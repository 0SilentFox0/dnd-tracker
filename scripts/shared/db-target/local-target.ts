import {
    assertSeedTarget,
    databaseHost,
} from '@/scripts/shared/db-target/seed-target';

/** `assertSeedTarget` for a script without `--allow-remote`: a remote host is refused without advising that flag */
export function assertLocalTarget(url: string | undefined): string {
    const host = databaseHost(url);

    try {
        return assertSeedTarget(url, false);
    } catch {
        throw new Error(
            `DATABASE_URL points to ${host}, this script runs only against a local database`
        );
    }
}
