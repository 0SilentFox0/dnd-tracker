import type { BrowserContext, Page } from 'playwright';
import sharp from 'sharp';

import type { ShotDef, ShotMeta, ShotStep } from '@/lib/onboarding/help/shots';
import { ACTIVE_PALETTE_KEY, paletteStorageKey } from '@/lib/theme/client';
import { clamp } from '@/lib/utils/common/clamp';

const VIEWPORTS = {
    desktop: { width: 1440, height: 900 },
    phone: { width: 390, height: 844 },
} as const;

const TIMEOUT_MS = 20_000;

const MIN_CROP = { width: 960, height: 600, phoneHeight: 480 };

// the account that captures is not the reader's: a blank avatar instead of its photo
const ANONYMOUS_STYLE = `
    span[aria-hidden].rounded-full.border-hud-line { background: var(--hud-line) !important }
    span[aria-hidden].rounded-full.border-hud-line > * { visibility: hidden !important }
    div.pointer-events-none.fixed[class*="call-dock-h"] { visibility: hidden !important }
    div.fixed.items-end[class*="float-bottom"] { visibility: hidden !important }
`;

const TOUR_VALUE = /^[a-z]+(\.[a-z0-9-]+)+$/;

export const selectorOf = (value: string) =>
    TOUR_VALUE.test(value) ? `[data-tour="${value}"]` : value;

const locate = (page: Page, value: string) =>
    page.locator(selectorOf(value)).filter({ visible: true }).first();

interface Box {
    x: number;
    y: number;
    width: number;
    height: number;
}

export function percentBox(
    id: string,
    box: Box,
    frame: { width: number; height: number }
): NonNullable<ShotMeta['box']> {
    // subpixel layout may overshoot the edge
    const slack = 1;

    if (
        box.x < -slack ||
        box.y < -slack ||
        box.x + box.width > frame.width + slack ||
        box.y + box.height > frame.height + slack
    )
        throw new Error(
            `${id}: target is outside the frame (${JSON.stringify(box)} in ${frame.width}x${frame.height})`
        );

    const percent = (value: number, total: number) =>
        Math.round(clamp(value / total, 0, 1) * 10_000) / 100;

    return {
        x: percent(box.x, frame.width),
        y: percent(box.y, frame.height),
        w: percent(box.width, frame.width),
        h: percent(box.height, frame.height),
    };
}

const PALETTE = 'tavern';

/** English dark UI, no onboarding hints and no admin link. Answered here, so nothing is written for the user */
export async function prepareContext(
    context: BrowserContext,
    { baseURL, userId }: { baseURL: string; userId: string }
) {
    const settings = { userId, palette: PALETTE };

    // tsx wraps named functions in a helper the page does not have
    await context.addInitScript('globalThis.__name = (fn) => fn');

    await context.addInitScript(
        (entries) => {
            for (const [key, value] of entries)
                localStorage.setItem(key, value);
        },
        [
            [ACTIVE_PALETTE_KEY, JSON.stringify(settings)],
            [paletteStorageKey(userId), PALETTE],
            // a shot that switches it must not change the next one
            ['dm-tools-mode', 'simple'],
        ]
    );
    await context.route('**/api/theme', (route) =>
        route.fulfill({ json: settings })
    );
    await context.addCookies([
        { name: 'NEXT_LOCALE', value: 'en', url: baseURL },
    ]);
    await context.route('**/api/onboarding', (route) =>
        route.fulfill({ json: { flags: { 'hint:*': '1' }, audiences: [] } })
    );
    await context.route('**/api/onboarding/flags', (route) =>
        route.fulfill({ json: { ok: true } })
    );
    await context.route('**/api/admin/me', (route) =>
        route.fulfill({ json: { isAdmin: false } })
    );
}

/** What must not show: texts to replace and the avatar picture to blank */
export interface Redaction {
    replace: [string, string][];
    avatars: string[];
}

// a value is text, not a pattern
const escaped = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function redact(page: Page, { replace, avatars }: Redaction) {
    await page.evaluate(
        ({ rules, pictures }) => {
            const clean = (text: string) =>
                rules.reduce(
                    (out, [pattern, value]) =>
                        out.replace(new RegExp(pattern, 'gi'), value),
                    text
                );

            const walker = document.createTreeWalker(
                document.body,
                NodeFilter.SHOW_TEXT
            );

            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                const text = node.nodeValue ?? '';

                if (clean(text) !== text) node.nodeValue = clean(text);
            }

            for (const field of document.querySelectorAll('input, textarea')) {
                const input = field as HTMLInputElement;

                if (input.type !== 'file') input.value = clean(input.value);
            }

            for (const img of document.images) {
                const src = decodeURIComponent(img.currentSrc || img.src);

                if (pictures.some((picture) => src.includes(picture)))
                    img.style.visibility = 'hidden';
            }
        },
        {
            rules: replace.map(([from, to]) => [escaped(from), to] as const),
            pictures: avatars,
        }
    );
}

/** The region saved for a `crop` shot: the target with air around it, never smaller than readable */
export function cropRegion(
    box: Box,
    frame: { width: number; height: number },
    tight = false
): Box {
    const pad = tight ? 6 : 48;

    const side = (from: number, size: number, least: number, max: number) => {
        const length = Math.round(clamp(size + pad * 2, least, max));

        return {
            start: Math.round(
                clamp(from + size / 2 - length / 2, 0, max - length)
            ),
            length,
        };
    };

    const phone = frame.width < MIN_CROP.width;

    const least = tight
        ? { width: 0, height: 0 }
        : {
              width: phone ? frame.width : MIN_CROP.width,
              height: phone ? MIN_CROP.phoneHeight : MIN_CROP.height,
          };

    const x = side(box.x, box.width, least.width, frame.width);

    const y = side(box.y, box.height, least.height, frame.height);

    return { x: x.start, y: y.start, width: x.length, height: y.length };
}

async function settle(page: Page) {
    // polling or a socket may keep the network busy
    await page
        .waitForLoadState('networkidle', { timeout: TIMEOUT_MS })
        .catch(() => undefined);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(
        () =>
            [...document.images].every((img) => {
                const box = img.getBoundingClientRect();

                const inView =
                    box.width > 0 &&
                    box.bottom > 0 &&
                    box.top < window.innerHeight &&
                    box.right > 0 &&
                    box.left < window.innerWidth;

                return !inView || img.complete;
            }),
        undefined,
        { timeout: TIMEOUT_MS }
    );
}

async function runStep(page: Page, step: ShotStep) {
    if ('press' in step) return page.keyboard.press(step.press);

    if ('pause' in step) return page.waitForTimeout(step.pause);

    if ('waitFor' in step)
        return locate(page, step.waitFor).waitFor({ timeout: TIMEOUT_MS });

    if ('hover' in step)
        return locate(page, step.hover).hover({ timeout: TIMEOUT_MS });

    if ('dblclick' in step)
        return locate(page, step.dblclick).dblclick({ timeout: TIMEOUT_MS });

    if ('upload' in step)
        return page.locator('input[type=file]').setInputFiles(step.upload);

    if ('scroll' in step)
        return locate(page, step.scroll).evaluate((el) =>
            el.scrollIntoView({ block: 'start' })
        );

    if (step.optional) {
        await settle(page);

        if (!(await locate(page, step.click).isVisible())) return;
    }

    await locate(page, step.click).click({
        timeout: TIMEOUT_MS,
        force: step.force,
    });
}

async function targetOf(page: Page, def: ShotDef) {
    if (def.target === null) return null;

    const target = locate(page, def.target);

    await target.waitFor({ timeout: TIMEOUT_MS }).catch(() => {
        throw new Error(`${def.id}: target not found: ${def.target}`);
    });

    return target;
}

// lazy pictures arrive after the network goes quiet; a broken one only costs the timeout
async function imagesLoaded(page: Page) {
    await page
        .waitForFunction(
            () =>
                [...document.images].every((img) => {
                    const box = img.getBoundingClientRect();

                    const onScreen =
                        box.width > 0 &&
                        box.bottom > 0 &&
                        box.top < window.innerHeight;

                    return !onScreen || (img.complete && img.naturalWidth > 0);
                }),
            undefined,
            { timeout: TIMEOUT_MS }
        )
        .catch(() => {});
    await page.waitForTimeout(600);
}

export async function captureShot(
    page: Page,
    {
        def,
        path,
        redaction,
    }: { def: ShotDef; path: string; redaction?: Redaction }
): Promise<{ webp: Buffer; meta: ShotMeta }> {
    const frame = VIEWPORTS[def.viewport ?? 'desktop'];

    await page.setViewportSize(frame);
    await page.goto(path);

    const opened = new URL(page.url()).pathname;

    if (opened !== new URL(path, page.url()).pathname)
        throw new Error(`${def.id}: redirected to ${opened}`);

    for (const step of def.steps ?? [])
        await runStep(page, step).catch((error: Error) => {
            throw new Error(
                `${def.id}: step ${JSON.stringify(step)} failed: ${error.message}`
            );
        });

    const target = await targetOf(page, def);

    await settle(page);
    await imagesLoaded(page);

    if (redaction) await redact(page, redaction);

    const bounds = target && (await target.boundingBox());

    if (target && !bounds)
        throw new Error(`${def.id}: target not found: ${def.target}`);

    // checks against the whole screen first: a crop cannot show what the screen does not
    if (bounds) percentBox(def.id, bounds, frame);

    const region =
        def.crop && bounds
            ? cropRegion(bounds, frame, def.crop === 'tight')
            : { x: 0, y: 0, ...frame };

    const box =
        bounds &&
        percentBox(
            def.id,
            { ...bounds, x: bounds.x - region.x, y: bounds.y - region.y },
            region
        );

    const png = await page.screenshot({
        animations: 'disabled',
        clip: region,
        style: [
            ANONYMOUS_STYLE,
            ...(def.hide ?? []).map(
                (selector) => `${selector} { visibility: hidden !important }`
            ),
        ].join('\n'),
    });

    return {
        webp: await sharp(png).webp({ quality: 88 }).toBuffer(),
        meta: { width: region.width, height: region.height, box },
    };
}
