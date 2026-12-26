import { type MascotMode } from '@/components/auth/pancake-auth-mascot';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, useForm } from '@inertiajs/react';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { type FormEventHandler, useRef, useState } from 'react';

interface ResetPasswordProps {
    token: string;
    email: string;
}

type ResetPasswordForm = {
    token: string;
    email: string;
    password: string;
    password_confirmation: string;
};

export default function ResetPassword({ token, email }: ResetPasswordProps) {
    const [showPassword, setShowPassword] = useState(false);
    const [mascotMode, setMascotMode] = useState<MascotMode>('idle');
    const passwordFocusedRef = useRef(false);

    const { data, setData, post, processing, errors, reset } = useForm<ResetPasswordForm>({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('password.store'), {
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

    return (
        <AuthLayout
            eyebrow="Account recovery"
            title="Choose a new password"
            description="Enter a fresh password for your Pancake account."
            mascotMode={mascotMode}
        >
            <Head title="Reset password" />

            <form onSubmit={submit} className="flex flex-col gap-4">
                <div className="grid gap-1.5">
                    <Label htmlFor="email" className="text-xs font-semibold">
                        Email
                    </Label>
                    <Input
                        id="email"
                        type="email"
                        name="email"
                        autoComplete="email"
                        value={data.email}
                        className="h-11 rounded-2xl opacity-75"
                        readOnly
                        onChange={(e) => setData('email', e.target.value)}
                    />
                    <InputError message={errors.email} />
                </div>

                <div className="grid gap-1.5">
                    <Label htmlFor="password" className="text-xs font-semibold">
                        New password
                    </Label>
                    <div className="relative">
                        <Input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            autoComplete="new-password"
                            value={data.password}
                            className="h-11 rounded-2xl pr-10"
                            autoFocus
                            onFocus={() => {
                                passwordFocusedRef.current = true;
                                setMascotMode(showPassword ? 'peek' : 'cover');
                            }}
                            onBlur={() => {
                                passwordFocusedRef.current = false;
                                setMascotMode('idle');
                            }}
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="At least 8 characters"
                        />
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={handleTogglePassword}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-full"
                        >
                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                    </div>
                    <InputError message={errors.password} />
                </div>

                <div className="grid gap-1.5">
                    <Label htmlFor="password_confirmation" className="text-xs font-semibold">
                        Confirm password
                    </Label>
                    <Input
                        id="password_confirmation"
                        type={showPassword ? 'text' : 'password'}
                        name="password_confirmation"
                        autoComplete="new-password"
                        value={data.password_confirmation}
                        className="h-11 rounded-2xl"
                        onFocus={() => {
                            passwordFocusedRef.current = true;
                            setMascotMode(showPassword ? 'peek' : 'cover');
                        }}
                        onBlur={() => {
                            passwordFocusedRef.current = false;
                            setMascotMode('idle');
                        }}
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        placeholder="Repeat new password"
                    />
                    <InputError message={errors.password_confirmation} />
                </div>

                <Button type="submit" className="mt-1 h-11 w-full rounded-full font-bold" disabled={processing}>
                    {processing && <LoaderCircle className="size-4 animate-spin" />}
                    Save new password
                </Button>
            </form>
        </AuthLayout>
    );
}
