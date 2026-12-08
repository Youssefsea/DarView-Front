import { Suspense } from 'react';
import { ResetPassword } from '@/components/ResetPassword';
export const metadata = { title: 'Reset your password' };
export default function Page() { return <Suspense><ResetPassword /></Suspense>; }
