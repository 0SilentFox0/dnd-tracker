import { expect, it } from 'vitest';

import { readSource, sources } from './helpers/source-files';

const DELETE = /(?:storage|bucket|\))\s*\.remove\(/i;

const GUARD = 'lib/supabase/storage/remove-objects.ts';

it('stored files are deleted only through removeObjects', () => {
    expect(DELETE.test("bucket.remove(['a'])")).toBe(true);
    expect(DELETE.test("createAdminClient()\n.storage.from(b)\n.remove(p)")).toBe(true);

    const files = ['app/api', 'lib/ai', 'lib/server', 'lib/supabase', 'systems']
        .flatMap(sources)
        .filter((file) => file !== GUARD && DELETE.test(readSource(file)));

    expect(files).toEqual([]);
});
