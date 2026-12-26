import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowRight, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { type FormEventHandler, useState } from 'react';

type LoginForm = {
    email: string;
    password: string;
    remember: boolean;
};

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
}

export default function Login({ status, canResetPassword }: LoginProps) {
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm<LoginForm>({
        email: '',
        password: '',
        remember: false,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <AuthLayout
            eyebrow="Welcome back"
            title="Sign in to Pancake"
            description="Jump straight back into your hub."
            activeAuthTab="login"
        >
            <Head title="Log in" />

            {status && (
                <div
                    className="mb-4 rounded-2xl px-3.5 py-2.5 text-center text-xs font-semibold"
                    style={{ backgroundColor: 'var(--c-ok-ctr)', color: 'var(--on-c-ok-ctr)' }}
                >
                    {status}
                </div>
            )}

            <form className="flex flex-col gap-4" onSubmit={submit}>
                <div className="grid gap-1.5">
                    <Label htmlFor="email" className="text-xs font-semibold">
                        Email
                    </Label>
                    <Input
                        id="email"
                        type="email"
                        inputMode="email"
                        autoCapitalize="none"
                        autoCorrect="off"
                        enterKeyHint="next"
                        required
                        autoFocus
                        tabIndex={1}
                        autoComplete="email"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        placeholder="you@example.com"
                        className="h-11 rounded-2xl"
                    />
                    <InputError message={errors.email} />
                </div>

                <div className="grid gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="password" className="text-xs font-semibold">
                            Password
                        </Label>
                        {canResetPassword && (
                            <Link
                                href={route('password.request')}
                                tabIndex={5}
                                className="text-primary text-xs font-semibold hover:underline"
                            >
                                Forgot?
                            </Link>
                        )}
                    </div>
                    <div className="relative">
                        <Input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            enterKeyHint="go"
                            required
                            tabIndex={2}
                            autoComplete="current-password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="Enter your password"
                            className="h-11 rounded-2xl pr-10"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-full"
                        >
                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                    </div>
                    <InputError message={errors.password} />
                </div>

                <div className="flex items-center gap-2.5 pt-0.5">
                    <Checkbox
                        id="remember"
                        name="remember"
                        tabIndex={3}
                        checked={data.remember}
                        onCheckedChange={(checked) => setData('remember', checked === true)}
                    />
                    <Label htmlFor="remember" className="text-muted-foreground cursor-pointer text-xs font-medium">
                        Keep me signed in
                    </Label>
                </div>

                <Button type="submit" className="mt-1 h-11 w-full rounded-full font-bold" tabIndex={4} disabled={processing}>
                    {processing ? <LoaderCircle className="size-4 animate-spin" /> : null}
                    Log in
                    {!processing && <ArrowRight className="size-4" />}
                </Button>
            </form>
        </AuthLayout>
    );
}
