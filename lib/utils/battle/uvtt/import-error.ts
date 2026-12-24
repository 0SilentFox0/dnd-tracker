export class UvttImportError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'UvttImportError';
    }
}
