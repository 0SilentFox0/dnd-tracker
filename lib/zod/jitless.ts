import { config } from 'zod/v4/core';

// `z.object()` probes `new Function`: an enforced CSP blocks it and every probe is a violation report. The server keeps the compiled parsers.
config({ jitless: true });
