import { Button } from '@/components/ui/button';
import AuthLayout from '@/layouts/auth-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type FormEventHandler } from 'react';

export default function VerifyEmail({ status }: { status?: string }) {
    const { post, processing } = useForm({});

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('verification.send'));
    };

    return (
        <AuthLayout
            eyebrow="Almost there"
            title="Verify your email"
            description="Click the verification link we just emailed you to activate your account."
        >
            <Head title="Email verification" />

            {status === 'verification-link-sent' && (
                <div
                    className="mb-4 rounded-2xl px-3.5 py-2.5 text-center text-xs font-semibold"
                    style={{ backgroundColor: 'var(--c-ok-ctr)', color: 'var(--on-c-ok-ctr)' }}
                >
                    A fresh verification link has been sent to your email address.
                </div>
            )}

            <form onSubmit={submit} className="flex flex-col gap-4">
                <Button type="submit" disabled={processing} className="h-11 w-full rounded-full font-bold">
                    {processing && <LoaderCircle className="size-4 animate-spin" />}
                    Resend verification email
                </Button>

                <div className="text-center">
                    <Link
                        href={route('logout')}
                        method="post"
                        as="button"
                        className="text-muted-foreground hover:text-foreground text-xs font-semibold underline-offset-4 hover:underline"
                    >
                        Log out
                    </Link>
                </div>
            </form>
        </AuthLayout>
    );
}
