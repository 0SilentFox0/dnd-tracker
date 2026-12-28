import { execFileSync, spawn } from 'node:child_process';
import {
    chmodSync,
    existsSync,
    mkdirSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { type Browser, type BrowserContext, chromium } from 'playwright';

export const AUTH_FILE = path.join(process.cwd(), '.help-shots', 'auth.json');

const PROFILE_DIR = path.join(process.cwd(), '.help-shots', 'profile');

const CHROME =
    process.env.HELP_SHOTS_CHROME ??
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const LOGIN_TIMEOUT_MS = 30 * 60 * 1000;

const POLL_MS = 2000;

// Chrome writes the cookie file lazily
const FLUSH_MS = 3000;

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

type State = Awaited<ReturnType<BrowserContext['storageState']>>;

/** The session of this app only: a sign-in profile also holds the provider's cookies */
export function localState(state: State, baseURL: string): State {
    const { hostname, origin } = new URL(baseURL);

    return {
        cookies: state.cookies.filter((c) => c.domain === hostname),
        origins: state.origins.filter((o) => o.origin === origin),
    };
}

async function saveSession(context: BrowserContext, baseURL: string) {
    const state = localState(await context.storageState(), baseURL);

    mkdirSync(path.dirname(AUTH_FILE), { recursive: true, mode: 0o700 });
    writeFileSync(AUTH_FILE, JSON.stringify(state), { mode: 0o600 });
    chmodSync(AUTH_FILE, 0o600);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const removeProfile = () =>
    rmSync(PROFILE_DIR, { recursive: true, force: true, maxRetries: 5 });

/** Reads the names only, never the values */
function hasAuthCookie(hostname: string): boolean {
    const file = ['Default/Network/Cookies', 'Default/Cookies']
        .map((name) => path.join(PROFILE_DIR, name))
        .find((candidate) => existsSync(candidate));

    if (!file) return false;

    const query = `select count(*) from cookies where host_key='${hostname}' and name like 'sb-%-auth-token%' and name not like '%code-verifier%'`;

    try {
        const count = execFileSync(
            'sqlite3',
            [`file:${file}?mode=ro&immutable=1`, query],
            { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
        );

        return Number(count) > 0;
    } catch {
        // caught in the middle of a write
        return false;
    }
}

/** An ordinary Chrome without automation flags: Google refuses to sign in a driven one */
async function signInByHand(baseURL: string) {
    const browser = spawn(
        CHROME,
        [
            `--user-data-dir=${PROFILE_DIR}`,
            '--no-first-run',
            '--no-default-browser-check',
            '--new-window',
            `${baseURL}/sign-in`,
        ],
        { stdio: 'ignore' }
    );

    let running = true;

    const exited = new Promise<void>((resolve) => {
        const done = () => {
            running = false;
            resolve();
        };

        browser.once('exit', done);
        browser.once('error', done);
    });

    const abort = () => {
        browser.kill();
        removeProfile();
        process.exit(130);
    };

    process.once('SIGINT', abort);
    process.once('SIGTERM', abort);

    try {
        const { hostname } = new URL(baseURL);

        const deadline = Date.now() + LOGIN_TIMEOUT_MS;

        while (!hasAuthCookie(hostname)) {
            if (!running || Date.now() > deadline)
                throw new Error('Chrome was closed or timed out before sign-in.');

            await sleep(POLL_MS);
        }

        await sleep(FLUSH_MS);
    } finally {
        browser.kill();
        await exited;
        process.off('SIGINT', abort);
        process.off('SIGTERM', abort);
    }
}

async function extractSession(baseURL: string) {
    const context = await chromium.launchPersistentContext(PROFILE_DIR, {
        channel: 'chrome',
        headless: true,
        // the defaults replace the keychain, and then the cookies cannot be decrypted
        ignoreDefaultArgs: ['--use-mock-keychain', '--password-store=basic'],
    });

    try {
        const page = await context.newPage();

        await page.goto(`${baseURL}/campaigns`);

        if (new URL(page.url()).pathname.startsWith('/sign-in'))
            throw new Error('The sign-in was not accepted by the app.');

        await saveSession(context, baseURL);
    } finally {
        await context.close();
    }
}

export async function login(baseURL: string) {
    removeProfile();
    mkdirSync(PROFILE_DIR, { recursive: true, mode: 0o700 });

    try {
        console.info('Sign in in the opened Chrome window.');
        await signInByHand(baseURL);
        await extractSession(baseURL);
        console.info(`Session saved to ${AUTH_FILE}`);
    } finally {
        removeProfile();
    }
}

export interface Claims {
    sub: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
}

/** The claims of the access token in the Supabase session cookie (possibly split into chunks) */
export function claimsOf(
    cookies: readonly { name: string; value: string }[]
): Claims {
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

    const claims = token && JSON.parse(decode(token.split('.')[1]));

    if (typeof claims?.sub !== 'string')
        throw new Error(`The saved session has no user. ${LOGIN_HINT}`);

    return claims;
}

export async function withSession(
    { browser, baseURL }: { browser: Browser; baseURL: string },
    run: (context: BrowserContext, claims: Claims) => Promise<void>
) {
    const context = await browser.newContext({
        baseURL,
        storageState: AUTH_FILE,
        reducedMotion: 'reduce',
        // shots are saved at 2x for dense screens; ShotMeta stays in CSS pixels
        deviceScaleFactor: 2,
    });

    const page = await context.newPage();

    await page.goto('/campaigns');

    if (new URL(page.url()).pathname.startsWith('/sign-in'))
        throw new Error(`The saved session has expired. ${LOGIN_HINT}`);

    const claims = claimsOf(await context.cookies());

    await page.close();

    try {
        await run(context, claims);
    } finally {
        // the refresh token rotates: the next run needs the latest one
        await saveSession(context, baseURL);
    }
}
