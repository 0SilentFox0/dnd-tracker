const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function databaseHost(url: string | undefined): string {
    if (!url) throw new Error('DATABASE_URL не задано');

    return new URL(url).hostname;
}

export function assertSeedTarget(
    url: string | undefined,
    allowRemote: boolean
): string {
    const host = databaseHost(url);

    if (!LOCAL_HOSTS.has(host) && !allowRemote) {
        throw new Error(
            `DATABASE_URL вказує на ${host}, не на localhost. Додайте --allow-remote, якщо це свідомо.`
        );
    }

    return host;
}

export function assertStorageTarget(
    url: string | undefined,
    allowRemote: boolean
): string {
    if (!url) throw new Error('NEXT_PUBLIC_SUPABASE_URL не задано');

    const host = new URL(url).hostname;

    if (!LOCAL_HOSTS.has(host) && !allowRemote) {
        throw new Error(
            `Supabase Storage вказує на ${host}, не на localhost. Додайте --allow-remote, якщо це свідомо.`
        );
    }

    return host;
}
