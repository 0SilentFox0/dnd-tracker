import { authMetadata } from '@/app/(app)/(auth)/auth-metadata';
import { SignUpScreen } from '@/components/auth/AuthScreens';

export const generateMetadata = () =>
    authMetadata('signUp', { withDescription: true, canonical: '/sign-up' });

export default function SignUpPage() {
    return <SignUpScreen />;
}
