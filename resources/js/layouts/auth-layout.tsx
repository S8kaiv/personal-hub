import AuthLayoutTemplate, { type AuthSimpleLayoutProps } from '@/layouts/auth/auth-simple-layout';

export default function AuthLayout({ children, ...props }: AuthSimpleLayoutProps) {
    return <AuthLayoutTemplate {...props}>{children}</AuthLayoutTemplate>;
}
