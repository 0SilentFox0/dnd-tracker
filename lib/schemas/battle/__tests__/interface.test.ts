import { describe, expect, it } from 'vitest';

import { HUD_BLOCKS } from '@/lib/constants/battle/hud';
import { uiLayoutBodySchema } from '@/lib/schemas/battle/interface';
import { battleHud } from '@/lib/utils/battle/hud-layout';
import type { HudBlockId } from '@/types/battle/interface';

const body = (id: HudBlockId, extra: object) => ({
    screen: 'battle',
    baseVersion: 0,
    layout: { blocks: { [id]: { ...HUD_BLOCKS[id].default, ...extra } } },
});

const ok = (extra: object) =>
    uiLayoutBodySchema.safeParse(body('log', extra)).success;

describe('uiLayoutBodySchema: spacing, style and lock', () => {
    it('takes the fields', () => {
        expect(
            ok({
                m: [0, 40, 0, 8],
                p: 32,
                s: {
                    frame: 'thin',
                    bg: 40,
                    scale: 130,
                    font: 'narrow',
                    text: 120,
                },
                lock: true,
            })
        ).toBe(true);
    });

    it('refuses values out of range', () => {
        expect(ok({ s: { bg: 30 } })).toBe(false);
        expect(ok({ m: 41 })).toBe(false);
        expect(ok({ p: 33 })).toBe(false);
        expect(ok({ s: { scale: 90 } })).toBe(false);
        expect(ok({ s: { color: 'red' } })).toBe(false);
        expect(ok({ lock: false })).toBe(false);
    });

    it('takes a portrait size from its steps only', () => {
        const size = (avatar: number) =>
            uiLayoutBodySchema.safeParse(body('hero', { s: { avatar } }))
                .success;

        expect(size(125)).toBe(true);
        expect(size(110)).toBe(false);
    });

    it('refuses a portrait size on a block without portraits', () => {
        const parsed = uiLayoutBodySchema.parse(
            body('log', { s: { avatar: 125 } })
        );

        expect(
            battleHud.layoutIssues(parsed.layout!.blocks ?? {})
        ).toContainEqual({ path: 'blocks.log', code: 'style' });
    });

    it('leaves an unsupported style to the layout check', () => {
        const parsed = uiLayoutBodySchema.parse(
            body('dock', { s: { frame: 'thin' } })
        );

        expect(parsed.screen).toBe('battle');
        expect(
            battleHud.layoutIssues(parsed.layout!.blocks ?? {})
        ).toContainEqual({ path: 'blocks.dock', code: 'style' });
    });
});
