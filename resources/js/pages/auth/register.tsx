import { type MascotMode } from '@/components/auth/pancake-auth-mascot';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { Eye, EyeOff, LoaderCircle, Lock, Mail, User } from 'lucide-react';
import { type FormEventHandler, useEffect, useRef, useState } from 'react';

type RegisterForm = {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    website: string;
};

export default function Register() {
    const [showPassword, setShowPassword] = useState(false);
    const [mascotMode, setMascotMode] = useState<MascotMode>('idle');
    const [activeField, setActiveField] = useState<'name' | 'email' | null>(null);
    const [errorTick, setErrorTick] = useState(0);
    const passwordFocusedRef = useRef(false);

    const { data, setData, post, processing, errors, reset } = useForm<RegisterForm>({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
        website: '',
    });

    const hasError = Boolean(errors.name || errors.email || errors.password || errors.password_confirmation);
    useEffect(() => {
        if (hasError) {
            setErrorTick((n) => n + 1);
            setMascotMode('idle');
        }
    }, [hasError, errors.name, errors.email, errors.password, errors.password_confirmation]);

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('register'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    const handleTogglePassword = () => {
        setShowPassword((prev) => {
            const next = !prev;
            if (passwordFocusedRef.current) {
                setMascotMode(next ? 'peek' : 'cover');
            }
            return next;
        });
    };

    const lookText = activeField === 'name' ? data.name : data.email;

    return (
        <AuthLayout
            eyebrow="Get started"
            title="Create account"
            mascotMode={mascotMode}
            mascotLookProgress={Math.min(1, lookText.length / 26)}
            mascotErrorTick={errorTick}
        >
            <Head title="Register" />

            <form className="flex flex-col gap-3.5" onSubmit={submit}>
                <div className="pointer-events-none sr-only" aria-hidden="true">
                    <label htmlFor="website">Website</label>
                    <input
                        id="website"
                        name="website"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={data.website}
                        onChange={(e) => setData('website', e.target.value)}
                    />
                </div>

                <div className="grid gap-1.5">
                    <Label htmlFor="name" className="text-muted-foreground pl-0.5 text-[11.5px] font-semibold">
                        Name
                    </Label>
                    <div className="group relative">
                        <User className="text-muted-foreground/70 group-focus-within:text-primary pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 transition-colors duration-150" />
                        <Input
                            id="name"
                            type="text"
                            enterKeyHint="next"
                            required
                            autoFocus
                            tabIndex={1}
                            autoComplete="name"
                            value={data.name}
                            onFocus={() => {
                                passwordFocusedRef.current = false;
                                setActiveField('name');
                                setMascotMode('email');
                            }}
                            onBlur={() => setMascotMode('idle')}
                            onChange={(e) => setData('name', e.target.value)}
                            disabled={processing}
                            placeholder="What should Pancake call you?"
                            className="bg-muted/40 h-11 rounded-2xl pl-10"
                        />
                    </div>
                    <InputError message={errors.name} />
                </div>

                <div className="grid gap-1.5">
                    <Label htmlFor="email" className="text-muted-foreground pl-0.5 text-[11.5px] font-semibold">
                        Email
                    </Label>
                    <div className="group relative">
                        <Mail className="text-muted-foreground/70 group-focus-within:text-primary pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 transition-colors duration-150" />
                        <Input
                            id="email"
                            type="email"
                            inputMode="email"
                            autoCapitalize="none"
                            autoCorrect="off"
                            enterKeyHint="next"
                            required
                            tabIndex={2}
                            autoComplete="email"
                            value={data.email}
                            onFocus={() => {
                                passwordFocusedRef.current = false;
                                setActiveField('email');
                                setMascotMode('email');
                            }}
                            onBlur={() => setMascotMode('idle')}
                            onChange={(e) => setData('email', e.target.value)}
                            disabled={processing}
                            placeholder="you@example.com"
                            className="bg-muted/40 h-11 rounded-2xl pl-10"
                        />
                    </div>
                    <InputError message={errors.email} />
                </div>

                <div className="grid gap-1.5">
                    <Label htmlFor="password" className="text-muted-foreground pl-0.5 text-[11.5px] font-semibold">
                        Password
                    </Label>
                    <div className="group relative">
                        <Lock className="text-muted-foreground/70 group-focus-within:text-primary pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 transition-colors duration-150" />
                        <Input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            enterKeyHint="next"
                            required
                            tabIndex={3}
                            autoComplete="new-password"
                            value={data.password}
                            onFocus={() => {
                                passwordFocusedRef.current = true;
                                setMascotMode(showPassword ? 'peek' : 'cover');
                            }}
                            onBlur={() => {
                                passwordFocusedRef.current = false;
                                setMascotMode('idle');
                            }}
                            onChange={(e) => setData('password', e.target.value)}
                            disabled={processing}
                            placeholder="8+ characters"
                            className="bg-muted/40 h-11 rounded-2xl pr-10 pl-10"
                        />
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={handleTogglePassword}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="pressable text-muted-foreground hover:text-foreground absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-full"
                        >
                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                    </div>
                    <InputError message={errors.password} />
                </div>

                <div className="grid gap-1.5">
                    <Label htmlFor="password_confirmation" className="text-muted-foreground pl-0.5 text-[11.5px] font-semibold">
                        Confirm password
                    </Label>
                    <div className="group relative">
                        <Lock className="text-muted-foreground/70 group-focus-within:text-primary pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 transition-colors duration-150" />
                        <Input
                            id="password_confirmation"
                            type={showPassword ? 'text' : 'password'}
                            enterKeyHint="go"
                            required
                            tabIndex={4}
                            autoComplete="new-password"
                            value={data.password_confirmation}
                            onFocus={() => {
                                passwordFocusedRef.current = true;
                                setMascotMode(showPassword ? 'peek' : 'cover');
                            }}
                            onBlur={() => {
                                passwordFocusedRef.current = false;
                                setMascotMode('idle');
                            }}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            disabled={processing}
                            placeholder="Repeat password"
                            className="bg-muted/40 h-11 rounded-2xl pl-10"
                        />
                    </div>
                    <InputError message={errors.password_confirmation} />
                </div>

                <Button type="submit" className="pressable mt-1.5 h-11.5 w-full rounded-full font-bold" tabIndex={5} disabled={processing}>
                    {processing ? <LoaderCircle className="size-4 animate-spin" /> : null}
                    Create account
                </Button>

                <p className="text-muted-foreground/85 text-center text-[11px] leading-relaxed">
                    By creating an account, you agree to our{' '}
                    <Link href={route('legal.terms')} className="text-foreground/85 underline underline-offset-2 hover:text-primary">
                        Terms
                    </Link>{' '}
                    and{' '}
                    <Link href={route('legal.privacy')} className="text-foreground/85 underline underline-offset-2 hover:text-primary">
                        Privacy Policy
                    </Link>
                    .
                </p>

                <p className="text-muted-foreground pt-1 text-center text-xs">
                    Already have an account?{' '}
                    <Link href={route('login')} prefetch className="text-primary font-bold hover:underline">
                        Sign in
                    </Link>
                </p>
            </form>
        </AuthLayout>
    );
}
