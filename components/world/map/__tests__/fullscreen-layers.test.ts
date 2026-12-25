import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(file, 'utf8');

const HOSTS = [
    'components/world/editor/page/EditorViewport.tsx',
    'components/world/play/PlayMapStage.tsx',
];

const LAYER = 50;

describe('what opens over the map in full screen', () => {
    it.each(HOSTS)('%s goes full screen on the shared layer', (file) => {
        expect(read(file)).toContain(`'fixed inset-0 z-${LAYER} h-dvh`);
    });

    // portaled or mounted after the page, so an equal z-index is enough
    it.each([
        'components/ui/dialog.tsx',
        'components/ui/responsive-dialog.tsx',
        'components/ui/popover.tsx',
        'components/ui/dropdown-menu.tsx',
        'components/ui/select.tsx',
        'components/ui/tooltip.tsx',
        'components/common/shell/ToastHost.tsx',
    ])('%s is not below it', (file) => {
        const layers = [...read(file).matchAll(/\bz-(\d+)\b/g)].map(([, z]) =>
            Number(z)
        );

        expect(Math.min(...layers)).toBeGreaterThanOrEqual(LAYER);
    });

    it('toasts are mounted after the page', () => {
        const layout = read('app/(app)/campaigns/[id]/layout.tsx');

        const call = read('components/call/CallProvider.tsx');

        expect(layout.indexOf('<NotificationsHost')).toBeGreaterThan(
            layout.lastIndexOf('{content}')
        );
        expect(call.indexOf('<ToastHost')).toBeGreaterThan(
            call.lastIndexOf('{children}')
        );
    });

    it('a side sheet of the world map raises itself over it', () => {
        const low = readdirSync('components/world', {
            recursive: true,
            encoding: 'utf8',
        }).filter((file) => {
            if (!file.endsWith('.tsx')) return false;

            const code = read(`components/world/${file}`);

            return (
                code.includes("from '@/components/ui/side-sheet'") &&
                !code.includes(`[:root[data-map-fullscreen]_&]:z-${LAYER}`)
            );
        });

        expect(low).toEqual([]);
    });
});
