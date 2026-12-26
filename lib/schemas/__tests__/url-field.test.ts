import { describe, expect, it } from 'vitest';

import { urlField } from '@/lib/schemas/common';

describe('urlField', () => {
    it.each(['https://a.test/x.png', 'http://a.test', 'data:image/png;base64,AAAA'])(
        'takes %s',
        (url) => expect(urlField().safeParse(url).success).toBe(true)
    );

    it.each([
        'javascript:alert(1)',
        'JavaScript:alert(1)',
        'data:text/html,<script>1</script>',
        'vbscript:x',
        'file:///etc/passwd',
    ])('refuses %s', (url) =>
        expect(urlField(2000).safeParse(url).success).toBe(false)
    );
});
