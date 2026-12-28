import type { BrowserContext, Page } from 'playwright';
import sharp from 'sharp';

import type { ShotDef, ShotMeta, ShotStep } from '@/lib/onboarding/help/shots';
import { clamp } from '@/lib/utils/common/clamp';

const VIEWPORTS = {
    desktop: { width: 1440, height: 900 },
    phone: { width: 390, height: 844 },
} as const;

const TIMEOUT_MS = 20_000;

// the account that captures is not the reader's: a blank avatar instead of its photo
const ANONYMOUS_STYLE = `
    a[href="/profile"] > span[aria-hidden] { background: var(--hud-line) !important }
    a[href="/profile"] > span[aria-hidden] > * { visibility: hidden !important }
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

/** English UI, no onboarding hints and no admin link. Answered here, so nothing is written for the user */
export async function prepareContext(context: BrowserContext, baseURL: string) {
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

    if ('waitFor' in step)
        return locate(page, step.waitFor).waitFor({ timeout: TIMEOUT_MS });

    if ('hover' in step)
        return locate(page, step.hover).hover({ timeout: TIMEOUT_MS });

    if (step.optional) {
        await settle(page);

        if (!(await locate(page, step.click).isVisible())) return;
    }

    await locate(page, step.click).click({ timeout: TIMEOUT_MS });
}

async function targetOf(page: Page, def: ShotDef) {
    if (def.target === null) return null;

    const target = locate(page, def.target);

    await target.waitFor({ timeout: TIMEOUT_MS }).catch(() => {
        throw new Error(`${def.id}: target not found: ${def.target}`);
    });

    return target;
}

export async function captureShot(
    page: Page,
    { def, path }: { def: ShotDef; path: string }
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

    const bounds = target && (await target.boundingBox());

    if (target && !bounds)
        throw new Error(`${def.id}: target not found: ${def.target}`);

    const box = bounds && percentBox(def.id, bounds, frame);

    const png = await page.screenshot({
        animations: 'disabled',
        style: ANONYMOUS_STYLE,
    });

    return {
        webp: await sharp(png).webp({ quality: 80 }).toBuffer(),
        meta: { ...frame, box },
    };
}
