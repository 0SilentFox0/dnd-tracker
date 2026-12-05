export class DemoCopyForbiddenError extends Error {
    constructor() {
        super('Not a demo copy of this user');
        this.name = 'DemoCopyForbiddenError';
    }
}

export class DemoCopyTimeoutError extends Error {
    constructor() {
        super('Demo copy was not ready in time');
        this.name = 'DemoCopyTimeoutError';
    }
}
