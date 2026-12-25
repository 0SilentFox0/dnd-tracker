// what Chrome, Safari and Firefox put into a request that got no answer
const BROWSER_TEXT = /^(failed to fetch|load failed|networkerror when attempting to fetch resource)/i;

let notice: string | null = null;

/** The translated text, installed by the root provider; without it the browser's own stays. */
export function setNetworkNotice(text: string | null): void {
    notice = text;
}

export const readableMessage = (message: string): string =>
    notice && BROWSER_TEXT.test(message) ? notice : message;

/** A TypeError still: the save queues read "not an ApiError" as "may have got through". */
export class NetworkError extends TypeError {
    constructor(cause: Error) {
        super(notice ?? cause.message, { cause });
        this.name = 'NetworkError';
    }
}

export const asNetworkError = <E>(error: E): E | NetworkError =>
    error instanceof Error && (error instanceof TypeError || BROWSER_TEXT.test(error.message))
        ? new NetworkError(error)
        : error;

export const rethrowNetworkError = (error: unknown): never => {
    throw asNetworkError(error);
};
