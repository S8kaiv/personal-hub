import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, LoaderCircle, Mail } from 'lucide-react';
import { type FormEventHandler } from 'react';

export default function ForgotPassword({ status }: { status?: string }) {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('password.email'));
    };

    return (
        <AuthLayout
            eyebrow="Account recovery"
            title="Reset your password"
            description="No stress — enter your email and we'll send a one-time reset link."
        >
            <Head title="Forgot password" />

            {status && (
                <div
                    className="mb-4 rounded-2xl px-3.5 py-2.5 text-center text-xs font-semibold"
                    style={{ backgroundColor: 'var(--c-ok-ctr)', color: 'var(--on-c-ok-ctr)' }}
                >
                    {status}
                </div>
            )}

            <form onSubmit={submit} className="flex flex-col gap-4">
                <div className="bg-muted/70 border-border/60 flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-xs leading-relaxed">
                    <Mail className="text-primary mt-0.5 size-4 shrink-0" />
                    <span className="text-muted-foreground">
                        We&apos;ll email a secure reset link to the address on your Pancake account.
                    </span>
                </div>

                <div className="grid gap-1.5">
                    <Label htmlFor="email" className="text-xs font-semibold">
                        Email
                    </Label>
                    <Input
                        id="email"
                        type="email"
                        name="email"
                        inputMode="email"
                        autoCapitalize="none"
                        autoCorrect="off"
                        autoComplete="email"
                        value={data.email}
                        autoFocus
                        onChange={(e) => setData('email', e.target.value)}
                        placeholder="you@example.com"
                        className="h-11 rounded-2xl"
                    />
                    <InputError message={errors.email} />
                </div>

                <Button type="submit" className="mt-1 h-11 w-full rounded-full font-bold" disabled={processing}>
                    {processing && <LoaderCircle className="size-4 animate-spin" />}
                    Send reset link
                </Button>

                <div className="pt-1 text-center">
                    <Link
                        href={route('login')}
                        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
                    >
                        <ArrowLeft className="size-3.5" />
                        Back to log in
                    </Link>
                </div>
            </form>
        </AuthLayout>
    );
}
