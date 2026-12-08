'use client';
import { Guard } from '@/components/Guard';
import { ListingForm } from '@/components/ListingForm';
export default function Page() { return <Guard roles={['OWNER', 'ADMIN']}><ListingForm /></Guard>; }
