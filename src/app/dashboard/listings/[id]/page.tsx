'use client';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { Guard } from '@/components/Guard';
import { ListingForm } from '@/components/ListingForm';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useMe } from '@/lib/hooks';
import { useI18n } from '@/lib/i18n';
function Edit() {
  const { id } = useParams<{ id: string }>(); const { t } = useI18n(); const { data: me } = useMe();
  const { data, error, refetch } = useQuery({ queryKey: ['property-edit', id], queryFn: () => api.properties.get(id).then((r) => r.property) });
  // A listing that is gone (deleted, or a link from an old tab) is not a failure to retry: the same
  // request will answer the same way for ever. Say what is true and offer the dashboard, the way the
  // tour page already does.
  // 404 for a listing that is gone, 422 for an address that never held a listing id: neither answers
  // differently on a second try.
  if (error instanceof ApiError && (error.status === 404 || error.status === 422)) return <div className="container-x py-12" data-testid="edit-missing"><EmptyState title={t('edit.missing')} hint={t('edit.missingHint')} action={{ href: '/dashboard', label: t('edit.back') }} /></div>;
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />; if (!data) return <div className="container-x py-12"><Skeleton className="h-96" /></div>;
  // Another owner's listing opened as your edit form: every save would be refused. An admin may edit
  // any listing, so the rule is the same one the API applies.
  if (me && me.role !== 'ADMIN' && data.owner.id !== me.id) return <div className="container-x py-12" data-testid="edit-not-yours"><EmptyState title={t('edit.notYours')} hint={t('edit.notYoursHint')} action={{ href: '/dashboard', label: t('edit.back') }} /></div>;
  return <ListingForm property={data} />;
}
export default function Page() { return <Guard roles={['OWNER', 'ADMIN']}><Edit /></Guard>; }
