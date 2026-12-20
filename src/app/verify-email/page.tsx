import { Suspense } from 'react';
import { VerifyEmail } from '@/components/VerifyEmail';
export const metadata = { title: 'Verify your email' };
export default function Page() { return <Suspense><VerifyEmail /></Suspense>; }
