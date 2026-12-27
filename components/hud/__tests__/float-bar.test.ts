import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');

describe('bars stuck to the bottom of a phone page', () => {
    it('raise what floats in the corner, above the rail rule', () => {
        const css = read('components/hud/hud.css');

        const rail = css.indexOf('html:has([data-rail-bar]):not(');

        const bar = css.indexOf('html:root:has([data-float-bar="page"])');

        expect(rail).toBeGreaterThan(-1);
        expect(bar).toBeGreaterThan(rail);
    });

    it('raise for a form bar only while it is sticky, higher for stacked buttons', () => {
        const css = read('components/hud/hud.css');

        const rules = css
            .split('\n')
            .filter((l) => l.includes('[data-float-bar="action"]'));

        expect(rules).toHaveLength(2);
        expect(rules[0]).toContain('max-width: 639.98px');
        expect(rules[1]).toContain('max-width: 639.98px');
        expect(rules[1]).toContain('> * ~ *');
        expect(read('components/ui/action-bar.tsx')).toContain(
            'data-float-bar="action"'
        );
    });

    it('include the roster bar of battle preparation', () => {
        expect(
            read('components/battle/setup/participants/RosterPhoneBar.tsx')
        ).toContain('data-float-bar="page"');
    });

    it('raise for a wide form bar up to the width where it stops being sticky', () => {
        const rules = read('components/hud/hud.css')
            .split('\n')
            .filter((l) => l.includes('[data-float-bar="form"]'));

        expect(rules).toHaveLength(2);
        expect(rules[0]).toContain('max-width: 767.98px');
        expect(rules[1]).toContain('max-width: 1023.98px');
        expect(rules.every((l) => l.includes('[data-read-only]'))).toBe(true);
    });

    it('raise the battle prompts above the dock, one over another', () => {
        expect(read('components/battle/turn/dock/DockPlate.tsx')).toContain(
            'data-float-bar="dock"'
        );
        expect(
            read('components/hud/hud.css')
                .split('\n')
                .filter((l) => l.includes('[data-float-bar="dock"]'))
        ).toHaveLength(2);
        expect(read('components/battle/scene/BattleScreen.tsx')).toContain(
            'bottom-[calc(1rem+var(--float-bottom,0px))]'
        );

        for (const prompt of [
            'components/battle/dm/DmRevivePrompt.tsx',
            'components/battle/plan/PlanPendingCard.tsx',
        ])
            expect(read(prompt)).not.toMatch(/\bfixed\b/);
    });

    it('raise the prompts over the phone hero cluster and the waiting label', () => {
        const bar = read(
            'components/battle/scene/layout/MobileBottomBar.tsx'
        );

        expect(bar).toContain("data-float-bar={hero ? 'dock' : undefined}");
        // the turn label is portalled into this node, inside the marked bar
        expect(bar).toContain('ref={bindDock}');
        expect(
            read('components/battle/scene/layout/MobileBattleLayout.tsx')
        ).toContain('<MobileBottomBar bindDock={bindDock} />');
    });

    it('lack no mark', () => {
        const unmarked = ['app', 'components', 'systems']
            .flatMap(walk)
            .filter((file) => stuckToBottom(read(file)))
            .filter((file) => !read(file).includes('data-float-bar'));

        expect(unmarked.sort()).toEqual(Object.keys(NOT_A_BAR).sort());
    });
});

const NOT_A_BAR: Record<string, string> = {
    'components/battle/wizards/spellbook/SpellDetailPage.tsx':
        'button inside a modal layer drawn above the pill',
    'components/hud/shell/BottomBar.tsx': 'the rail itself, --rail-bottom-h',
    'components/quiz/picks.css': 'scrollable reading panel without buttons',
    'components/ui/responsive-dialog.tsx': 'modal sheet drawn above the pill',
    'systems/wfrpcreation/ui/quiz/wfrp-quiz.css': 'sticky from 768px only',
};

const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);

        if (entry.isDirectory())
            return entry.name === '__tests__' ? [] : walk(path);

        return /\.(tsx?|css)$/.test(entry.name) ? [path] : [];
    });

const stuckToBottom = (source: string) =>
    source
        .split('\n')
        .some(
            (line) =>
                (/\bsticky\b/.test(line) && /\bbottom-[[\d]/.test(line)) ||
                (/\bfixed\b/.test(line) &&
                    /\binset-x-0\b/.test(line) &&
                    /\bbottom-0\b/.test(line)) ||
                (/position: *(sticky|fixed)/.test(line) &&
                    /[{;] *bottom:/.test(line))
        );
