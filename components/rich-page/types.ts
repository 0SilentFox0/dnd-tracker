export type RichPageLore = boolean | 'bestiary';

export interface ImageUploadPort {
    upload: (file: File) => Promise<string>;
    uploading: boolean;
}
