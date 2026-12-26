import { type MascotMode } from '@/components/auth/pancake-auth-mascot';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, useForm } from '@inertiajs/react';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { type FormEventHandler, useRef, useState } from 'react';

export default function ConfirmPassword() {
    const [showPassword, setShowPassword] = useState(false);
    const [mascotMode, setMascotMode] = useState<MascotMode>('idle');
    const passwordFocusedRef = useRef(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        password: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        post(route('password.confirm'), {
            onFinish: () => reset('password'),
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
            eyebrow="Security check"
            title="Confirm your password"
            description="Please verify your password before continuing."
            mascotMode={mascotMode}
        >
            <Head title="Confirm password" />

            <form onSubmit={submit} className="flex flex-col gap-4">
                <div className="grid gap-1.5">
                    <Label htmlFor="password" className="text-xs font-semibold">
                        Password
                    </Label>
                    <div className="relative">
                        <Input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            placeholder="Enter your password"
                            autoComplete="current-password"
                            value={data.password}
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
                            className="h-11 rounded-2xl pr-10"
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

                <Button type="submit" className="mt-1 h-11 w-full rounded-full font-bold" disabled={processing}>
                    {processing && <LoaderCircle className="size-4 animate-spin" />}
                    Confirm password
                </Button>
            </form>
        </AuthLayout>
    );
}
