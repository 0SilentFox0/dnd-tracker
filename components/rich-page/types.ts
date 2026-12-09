export interface ImageUploadPort {
    upload: (file: File) => Promise<string>;
    uploading: boolean;
}
