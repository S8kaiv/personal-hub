import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, useForm } from '@inertiajs/react';
import { ArrowRight, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { type FormEventHandler, useState } from 'react';

type RegisterForm = {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
};

function RegisterJourneyShowcase() {
    return (
        <>
            <div className="space-y-2.5">
                <p className="eyebrow-mono text-[#FFDF8C]">New user journey</p>
                <h2 className="text-2xl leading-[1.15] font-extrabold tracking-[-0.035em] text-[#FFEBD2]">
                    Minimal sign-up. Personalize right after.
                </h2>
                <p className="text-[13px] leading-relaxed text-[#FFEBD2]/70">
                    Just create your account here — your currency, theme color, subjects, and wallets wait in a quick, skippable setup right after.
                </p>
            </div>

            <div className="space-y-2.5">
                <div className="flex items-center gap-3 rounded-2xl border border-[#FFEBD2]/12 bg-white/[0.07] px-3.5 py-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#FFDF8C] text-xs font-extrabold text-[#3A2316]">
                        1
                    </span>
                    <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#FFEBD2]">Create your account</p>
                        <p className="text-[11px] text-[#FFEBD2]/60">Name, email &amp; password only</p>
                    </div>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-[#FFEBD2]/8 bg-white/[0.04] px-3.5 py-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#FFEBD2]/12 text-xs font-bold text-[#FFEBD2]/75">
                        2
                    </span>
                    <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#FFEBD2]/85">30-second setup</p>
                        <p className="text-[11px] text-[#FFEBD2]/55">Currency, theme seed, subjects &amp; wallets</p>
                    </div>
                </div>
            </div>
        </>
    );
}

export default function Register() {
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm<RegisterForm>({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('register'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <AuthLayout
            eyebrow="Step 1 · Account"
            title="Create your account"
            description="Just the basics — personalize your hub right after."
            activeAuthTab="register"
            showcase={<RegisterJourneyShowcase />}
        >
            <Head title="Register" />

            <form className="flex flex-col gap-4" onSubmit={submit}>
                <div className="grid gap-1.5">
                    <Label htmlFor="name" className="text-xs font-semibold">
                        Name
                    </Label>
                    <Input
                        id="name"
                        type="text"
                        enterKeyHint="next"
                        required
                        autoFocus
                        tabIndex={1}
                        autoComplete="name"
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        disabled={processing}
                        placeholder="What should Pancake call you?"
                        className="h-11 rounded-2xl"
                    />
                    <InputError message={errors.name} />
                </div>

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
                        tabIndex={2}
                        autoComplete="email"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        disabled={processing}
                        placeholder="you@example.com"
                        className="h-11 rounded-2xl"
                    />
                    <InputError message={errors.email} />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                        <Label htmlFor="password" className="text-xs font-semibold">
                            Password
                        </Label>
                        <div className="relative">
                            <Input
                                id="password"
                                type={showPassword ? 'text' : 'password'}
                                enterKeyHint="next"
                                required
                                tabIndex={3}
                                autoComplete="new-password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                disabled={processing}
                                placeholder="8+ characters"
                                className="h-11 rounded-2xl pr-9"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1 flex size-8 -translate-y-1/2 items-center justify-center rounded-full"
                            >
                                {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                            </button>
                        </div>
                        <InputError message={errors.password} />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="password_confirmation" className="text-xs font-semibold">
                            Confirm
                        </Label>
                        <Input
                            id="password_confirmation"
                            type={showPassword ? 'text' : 'password'}
                            enterKeyHint="go"
                            required
                            tabIndex={4}
                            autoComplete="new-password"
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            disabled={processing}
                            placeholder="Repeat password"
                            className="h-11 rounded-2xl"
                        />
                        <InputError message={errors.password_confirmation} />
                    </div>
                </div>

                <Button type="submit" className="mt-1 h-11 w-full rounded-full font-bold" tabIndex={5} disabled={processing}>
                    {processing ? <LoaderCircle className="size-4 animate-spin" /> : null}
                    Continue to setup
                    {!processing && <ArrowRight className="size-4" />}
                </Button>

                <p className="text-muted-foreground text-center text-[11px] leading-relaxed">
                    Next is a quick 3-step setup you can skip anytime.
                </p>
            </form>
        </AuthLayout>
    );
}
