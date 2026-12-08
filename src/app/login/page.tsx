import { Suspense } from 'react';
import { DemoLogin } from '@/components/DemoLogin';
import { AuthForm } from '@/components/AuthForm';
export const metadata = { title: 'Welcome back' };
export default function Page() { return <Suspense><AuthForm mode="login" />{process.env.NEXT_PUBLIC_DEMO === '1' && <DemoLogin />}</Suspense>; }
