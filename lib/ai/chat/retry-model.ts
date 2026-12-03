import { APICallError, type LanguageModel, wrapLanguageModel } from 'ai';

import 'server-only';

const TRANSIENT = new Set([502, 503, 504, 529]);

const RETRY_DELAY_MS = 1500;

export const isTransientUpstream = (error: unknown) =>
    APICallError.isInstance(error) &&
    error.statusCode !== undefined &&
    TRANSIENT.has(error.statusCode);

// Only the request phase is retried: once doStream resolves, output may be streamed to the user.
export function withTransientRetry(
    model: LanguageModel,
    delayMs = RETRY_DELAY_MS
): LanguageModel {
    if (typeof model === 'string') return model;

    return wrapLanguageModel({
        model,
        middleware: {
            specificationVersion: 'v4',
            wrapStream: async ({ doStream, params }) => {
                try {
                    return await doStream();
                } catch (error) {
                    if (!isTransientUpstream(error)) throw error;

                    await new Promise<void>((resolve, reject) => {
                        const signal = params.abortSignal;

                        if (signal?.aborted) return reject(error);

                        const onAbort = () => {
                            clearTimeout(timer);
                            reject(error);
                        };

                        const timer = setTimeout(() => {
                            signal?.removeEventListener('abort', onAbort);
                            resolve();
                        }, delayMs);

                        signal?.addEventListener('abort', onAbort, {
                            once: true,
                        });
                    });

                    return doStream();
                }
            },
        },
    });
}
