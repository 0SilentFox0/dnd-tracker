import { authMetadata } from '@/app/(app)/(auth)/auth-metadata';
import { ResetPasswordScreen } from '@/components/auth/AuthScreens';

export const generateMetadata = () => authMetadata('reset');

export default function ResetPasswordPage() {
    return <ResetPasswordScreen />;
}
