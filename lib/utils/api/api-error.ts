export class ApiError extends Error {
    constructor(
        message: string,
        public readonly status: number,
        public readonly url: string,
        public readonly body?: unknown,
        public readonly errorKey?: string
    ) {
        super(message);
        this.name = 'ApiError';
    }
}
