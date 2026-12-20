'use client';
import dynamic from 'next/dynamic';
export const MapLazy = dynamic(() => import('./MapView'), { ssr: false, loading: () => <div className="size-full skeleton" /> });
