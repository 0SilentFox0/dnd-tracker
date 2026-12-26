import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { contrastRatio } from '@/lib/theme/contrast-text-color';

const palettes = readFileSync('app/palettes.css', 'utf8');

const print = readFileSync(
    'app/(app)/campaigns/[id]/dm/print/print.css',
    'utf8'
);

const desk = ['', '-context', '-print']
    .map((part) =>
        readFileSync(`components/scenario/desk/scenario-desk${part}.css`, 'utf8')
    )
    .join('');

/** Custom properties of every rule with exactly this selector */
function tokensOf(css: string, selector: string): Record<string, string> {
    const rules = [
        ...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g),
    ].filter(([, head]) => head.trim() === selector);

    return Object.fromEntries(
        rules.flatMap(([, , body]) =>
            [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)].map(
                ([, name, value]) => [name, value.trim()]
            )
        )
    );
}

/** `#hex`, `var(--x)` and `color-mix(in srgb, a N%, b)` down to a hex */
function hex(value: string | undefined, tokens: Record<string, string>): string {
    if (!value) throw new Error('missing colour');

    if (value.startsWith('#')) return value;

    const ref = value.match(/^var\((--[\w-]+)\)$/)?.[1];

    if (ref) return hex(tokens[ref], tokens);

    const mix = value.match(/^color-mix\(in srgb, (.+) (\d+)%, (.+)\)$/);

    if (!mix) throw new Error(`cannot resolve ${value}`);

    const [a, b] = [mix[1], mix[3]].map((part) =>
        [1, 3, 5].map((i) => parseInt(hex(part, tokens).slice(i, i + 2), 16))
    );

    const share = Number(mix[2]) / 100;

    return `#${a
        .map((c, i) =>
            Math.round(c * share + b[i] * (1 - share))
                .toString(16)
                .padStart(2, '0')
        )
        .join('')}`;
}

// hud utilities resolve their tokens at :root, so light paper must re-point every one that a control on it uses
const INKS = [
    '--color-hud-ink',
    '--color-hud-text',
    '--color-hud-bone',
    '--color-hud-soft',
    '--color-hud-muted',
    '--color-hud-faint',
    '--color-hud-accent-fg',
];

const SURFACES = [
    '--color-hud-inset',
    '--color-hud-field',
    '--color-hud-panel',
    '--color-hud-panel-2',
];

const unreadable = (
    own: Record<string, string>,
    tokens: Record<string, string>,
    paper: string
) =>
    INKS.flatMap((ink) =>
        [paper, ...SURFACES.map((name) => own[name])].flatMap((surface) => {
            const ratio = contrastRatio(
                hex(own[ink], tokens),
                hex(surface, tokens)
            );

            return ratio < 4.5 ? [`${ink} on ${surface}: ${ratio.toFixed(2)}`] : [];
        })
    );

describe('HUD controls on light paper', () => {
    it.each(['tavern', 'parchment'])(
        'are readable on the page of the spell book (%s)',
        (palette) => {
            const own = tokensOf(palettes, 'html[data-palette] .spell-book');

            const tokens = {
                ...tokensOf(palettes, `html[data-palette="${palette}"]`),
                ...own,
            };

            expect(unreadable(own, tokens, 'var(--book-page)')).toEqual([]);
            expect(own['--muted-foreground']).toBe('var(--book-muted)');
        }
    );

    it('are readable on a printed page', () => {
        const own = tokensOf(print, '.print-page');

        expect(unreadable(own, own, '#ffffff')).toEqual([]);
        expect(hex(own['--palette-panel'], own)).toBe('#ffffff');
    });

    it('follow the theme of the scenario book', () => {
        const book = tokensOf(desk, '.scenario-book');

        const rail = tokensOf(
            desk,
            '.scenario-book .sd-ctx, .scenario-book [data-slot="side-sheet"]'
        );

        expect(book['--muted-foreground']).toBe('var(--ink-soft)');
        expect(
            [...INKS, ...SURFACES].filter((name) => !rail[name])
        ).toEqual([]);
    });
});
