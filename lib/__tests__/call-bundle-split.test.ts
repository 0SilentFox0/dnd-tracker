import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');

const LIVEKIT_IMPORT = /from\s+['"](@livekit\/|livekit)/;

const filesIn = (dir: string, ext: RegExp): string[] => {
    const abs = path.join(ROOT, dir);

    if (!fs.existsSync(abs)) return [];

    return fs
        .readdirSync(abs, { withFileTypes: true })
        .filter((e) => e.isFile() && ext.test(e.name))
        .map((e) => path.join(dir, e.name));
};

const eager = [
    ...filesIn('components/call', /\.tsx?$/),
    ...filesIn('lib/hooks/call', /\.tsx?$/),
    ...filesIn('components/sessions', /\.tsx?$/),
    'app/(app)/campaigns/[id]/layout.tsx',
];

describe('call bundle split', () => {
    it.each(eager)('%s imports no LiveKit module', (file) => {
        const source = fs.readFileSync(path.join(ROOT, file), 'utf8');

        expect(source).not.toMatch(LIVEKIT_IMPORT);
    });

    it('CallHost reaches the room only through dynamic()', () => {
        const file = path.join(ROOT, 'components/call/CallHost.tsx');

        if (!fs.existsSync(file)) return;

        const source = fs.readFileSync(file, 'utf8');

        expect(source).toContain('dynamic(');
        expect(source).not.toMatch(/^import[^;]*room\/CallRoom/m);
    });
});
