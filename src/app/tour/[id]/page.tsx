'use client';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { api } from '@/lib/api/endpoints';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { TourPlayer } from '@/components/tour/TourPlayer';
import { ErrorState, Spinner } from '@/components/ui/States';
import { ApiError } from '@/lib/api/client';

export default function TourPage() {
  const { id } = useParams<{ id: string }>(); const router = useRouter(); const { t, pick } = useI18n();
  // A reviewer opens a PENDING listing's tour from the admin panel, and the public payload only
  // answers for APPROVED listings: the one tour they were asked to check was the one they could not
  // see. ?preview=1 reads the owner/admin view, which answers in any status.
  // Read from the address rather than useSearchParams: the tour page is prerendered for the static
  // demo export, and that hook requires a Suspense boundary there.
  const [preview] = useState(() => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview') === '1');
  const tour = useQuery({ queryKey: ['tour', id, preview ? 'preview' : 'public'], queryFn: () => (preview ? api.tours.getForEditor(id) : api.tours.get(id)) });
  const prop = useQuery({ queryKey: ['property', id], queryFn: () => api.properties.get(id) });
  if (tour.isLoading) return <div className="h-[100svh] grid place-items-center bg-night text-paper"><Spinner /></div>;
  // A 404 means this listing has no tour (or no longer exists): say so and offer the way back,
  // instead of a generic error with a Retry that can never succeed.
  const missing = tour.error instanceof ApiError && tour.error.status === 404;
  if (tour.error && !missing) return <div className="h-[100svh] bg-night text-paper grid place-items-center"><ErrorState error={tour.error} onRetry={() => tour.refetch()} /></div>;
  if (missing || !tour.data || tour.data.scenes.length === 0) return <div className="h-[100svh] bg-night text-paper grid place-items-center text-center"><div><h1 className="font-display text-3xl mb-6">{t('tour.noTour')}</h1><Link className="btn-line text-paper border-paper/40" href={`/properties/${id}`}>{t('tour.back')}</Link></div></div>;
  const title = prop.data ? pick(prop.data.property.title.en, prop.data.property.title.ar) : undefined;
  return <>{title && <h1 className="sr-only">{title}</h1>}<TourPlayer tour={tour.data} title={title} onClose={() => router.push(`/properties/${id}`)} /></>;
}
