import {
    chmodSync,
    existsSync,
    mkdirSync,
    readdirSync,
    writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { type Browser, type BrowserContext, chromium } from 'playwright';

export const AUTH_FILE = path.join(process.cwd(), '.help-shots', 'auth.json');

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const LOGIN_TIMEOUT_MS = 10 * 60 * 1000;

const LOGIN_HINT = 'Run `pnpm help:shots --login` and sign in.';

export function localBaseUrl(value = 'http://localhost:3000'): string {
    const url = new URL(value);

    if (!LOCAL_HOSTS.has(url.hostname))
        throw new Error(`Refusing a base URL that is not local: ${url.origin}`);

    return url.origin;
}

/** Playwright's own build, else the newest cached one: the installed Chrome quits under this Playwright */
function chromiumPath(): string {
    const expected = chromium.executablePath();

    if (existsSync(expected)) return expected;

    const [root] = expected.split(/chromium-\d+/);

    const cached = readdirSync(root)
        .filter((name) => /^chromium-\d+$/.test(name))
        .sort()
        .reverse()
        .map((name) => expected.replace(/chromium-\d+/, name))
        .find((candidate) => existsSync(candidate));

    if (!cached)
        throw new Error(
            'No Chromium for Playwright. Run `pnpm exec playwright install chromium`.'
        );

    return cached;
}

export const launchBrowser = ({ headless }: { headless: boolean }) =>
    chromium.launch({ headless, executablePath: chromiumPath() });

export function assertSignedInBefore(file = AUTH_FILE) {
    if (!existsSync(file))
        throw new Error(`No saved session at ${file}. ${LOGIN_HINT}`);
}

async function saveSession(context: BrowserContext) {
    const state = await context.storageState();

    mkdirSync(path.dirname(AUTH_FILE), { recursive: true, mode: 0o700 });
    writeFileSync(AUTH_FILE, JSON.stringify(state), { mode: 0o600 });
    chmodSync(AUTH_FILE, 0o600);
}

export async function login(baseURL: string) {
    const browser = await launchBrowser({ headless: false });

    try {
        const context = await browser.newContext({ baseURL });

        const page = await context.newPage();

        await page.goto('/sign-in');
        console.info('Sign in (email and password) in the opened window.');
        await page.waitForURL(
            (url) =>
                url.origin === baseURL && url.pathname.startsWith('/campaigns'),
            { timeout: LOGIN_TIMEOUT_MS }
        );
        await saveSession(context);
        console.info(`Session saved to ${AUTH_FILE}`);
    } finally {
        await browser.close();
    }
}

/** The `sub` of the access token in the Supabase session cookie (possibly split into chunks) */
export function userIdOf(
    cookies: readonly { name: string; value: string }[]
): string {
    const chunks = cookies
        .flatMap((cookie) => {
            const match = /^sb-.+-auth-token(?:\.(\d+))?$/.exec(cookie.name);

            return match
                ? [{ index: Number(match[1] ?? 0), value: cookie.value }]
                : [];
        })
        .sort((a, b) => a.index - b.index);

    const joined = chunks.map((c) => c.value).join('');

    const decode = (text: string) =>
        Buffer.from(text, 'base64url').toString('utf8');

    const session = joined.startsWith('base64-')
        ? decode(joined.slice('base64-'.length))
        : decodeURIComponent(joined);

    const token = session ? JSON.parse(session).access_token : undefined;

    const sub = token && JSON.parse(decode(token.split('.')[1])).sub;

    if (typeof sub !== 'string')
        throw new Error(`The saved session has no user. ${LOGIN_HINT}`);

    return sub;
}

export async function withSession(
    { browser, baseURL }: { browser: Browser; baseURL: string },
    run: (context: BrowserContext, userId: string) => Promise<void>
) {
    const context = await browser.newContext({
        baseURL,
        storageState: AUTH_FILE,
        reducedMotion: 'reduce',
    });

    const page = await context.newPage();

    await page.goto('/campaigns');

    if (new URL(page.url()).pathname.startsWith('/sign-in'))
        throw new Error(`The saved session has expired. ${LOGIN_HINT}`);

    const userId = userIdOf(await context.cookies());

    await page.close();

    try {
        await run(context, userId);
    } finally {
        // the refresh token rotates: the next run needs the latest one
        await saveSession(context);
    }
}
