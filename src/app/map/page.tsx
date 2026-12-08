import { Suspense } from 'react';
import { MapPage } from '@/components/MapPage';
export const metadata = { title: 'Map' };
export default function Page() { return <Suspense><MapPage /></Suspense>; }
