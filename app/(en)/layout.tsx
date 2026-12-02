import { RootDocument, rootMetadata } from '@/components/layout/root-document';

export const metadata = rootMetadata;

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return <RootDocument lang="en">{children}</RootDocument>;
}
