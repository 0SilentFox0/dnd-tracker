import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('hud frame css lives in components/hud', () => {
    const hudTool = read('components/hud/tool/hud-tool.css');

    const battleHud = read('components/battle/hud/battle-hud.css');

    it('hud-tool.css defines frames, tiles and tool columns', () => {
        for (const selector of [
            '.hud-frame-panel {',
            '.hud-frame-next {',
            '.hud-frame-dock {',
            '.hud-tile {',
            '.hud-tool-col {',
            '.hud-tool-col-v > * + *:not(.hud-tool-handle)::before',
            '.hud-tool-col-h > * + *:not(.hud-tool-handle)::before',
        ]) {
            expect(hudTool).toContain(selector);
        }
    });

    it('battle-hud.css no longer carries them', () => {
        expect(battleHud).not.toContain('.hud-frame-panel {');
        expect(battleHud).not.toContain('.hud-tool-col {');
    });

    it('show routes import hud-tool.css directly', () => {
        for (const page of [
            'app/(app)/campaigns/[id]/show/page-client.tsx',
            'app/(app)/campaigns/[id]/dm/show/[deckId]/page-client.tsx',
        ]) {
            expect(read(page)).toContain("import '@/components/hud/tool/hud-tool.css';");
        }
    });
});
