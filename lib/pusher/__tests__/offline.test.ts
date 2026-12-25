import Pusher from 'pusher';
import { describe, expect, it } from 'vitest';

// a closed local port: without the stub of vitest-setup the request fails instead of leaving the machine
const server = new Pusher({
    appId: '1',
    key: 'k',
    secret: 's',
    host: '127.0.0.1',
    port: '1',
});

describe('the server Pusher in tests', () => {
    it('sends nothing', async () => {
        await expect(server.trigger('c', 'e', {})).resolves.toBeDefined();
        await expect(server.get({ path: '/channels' })).resolves.toBeDefined();
    });

    it('still signs a channel', () => {
        expect(server.authorizeChannel('1.1', 'private-c').auth).toMatch(/^k:/);
    });
});
