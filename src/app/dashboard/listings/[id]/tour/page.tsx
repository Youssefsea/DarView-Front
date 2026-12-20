'use client';
import { useParams } from 'next/navigation';
import { Guard } from '@/components/Guard';
import { TourEditorLoader } from '@/components/tour/TourEditor';
export default function Page() { const { id } = useParams<{ id: string }>(); return <Guard roles={['OWNER', 'ADMIN']}><TourEditorLoader id={id} /></Guard>; }
