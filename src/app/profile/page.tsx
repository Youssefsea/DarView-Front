'use client';
import { validateProfile } from '@/lib/profileValidation';
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { Guard } from '@/components/Guard';
import { useMe } from '@/lib/hooks';
import { useI18n } from '@/lib/i18n';
import { TextField, TextArea } from '@/components/ui/Field';
import { useToasts } from '@/stores/ui';

function Form() {
  const { data: me } = useMe(); const { t, locale } = useI18n(); const qc = useQueryClient(); const push = useToasts((s) => s.push);
  const [v, setV] = useState({ name: '', phone: '', whatsapp: '', bio: '' }); const [errs, setErrs] = useState<Record<string, string>>({});
  // A profile is typed and saved once, like a listing: nothing warned that leaving the page drops a
  // rewritten bio. The listing form and the tour editor already say so; this is the same treatment.
  const [baseline, setBaseline] = useState('');
  useEffect(() => { if (me) { const nv = { name: me.name, phone: me.phone, whatsapp: me.whatsapp ?? '', bio: me.bio ?? '' }; setV(nv); setBaseline(JSON.stringify(nv)); } }, [me]);
  const dirty = !!baseline && JSON.stringify(v) !== baseline;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const m = useMutation({ mutationFn: () => api.auth.updateProfile({ name: v.name.trim(), phone: v.phone, whatsapp: v.whatsapp.trim() || null, bio: v.bio.trim() || null }), onSuccess: (u) => { qc.setQueryData(['me'], u); push(t('profile.saved')); setErrs({}); const nv = { name: u.name, phone: u.phone, whatsapp: u.whatsapp ?? '', bio: u.bio ?? '' }; setV(nv); setBaseline(JSON.stringify(nv)); }, onError: (e) => { if (e instanceof ApiError && e.details) setErrs(Object.fromEntries(Object.entries(e.details).map(([k, a]) => [k, a[0]]))); else push(t('common.error'), 'err'); } });
  if (!me) return null;
  const submit = (e: React.FormEvent) => { e.preventDefault(); const er = Object.fromEntries(Object.entries(validateProfile(v)).map(([k, key]) => [k, t(key as Parameters<typeof t>[0])])); setErrs(er); if (!Object.keys(er).length) m.mutate(); };
  return (
    <div className="container-x py-16 max-w-3xl"><p className="kicker">{t('profile.title')}</p><h1 className="h-display text-5xl mt-2">{me.name}</h1>
      {dirty && <p className="text-sm text-clay mt-3" data-testid="profile-unsaved" role="status">{t('form.unsaved')}</p>}
      <p className="text-graphite mt-2 text-sm">{me.email} · {t('profile.role')}: {t(`profile.role${me.role}` as 'profile.roleBUYER')} · {t('profile.since')} {new Date(me.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-GB')}</p>
      <form onSubmit={submit} noValidate className="mt-12 space-y-6">
        <TextField label={t('auth.name')} value={v.name} maxLength={80} onChange={(e) => setV({ ...v, name: e.target.value })} error={errs.name} />
        <div className="grid sm:grid-cols-2 gap-6"><TextField label={t('auth.phone')} dir="ltr" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} error={errs.phone} /><TextField label={t('form.whatsapp')} dir="ltr" value={v.whatsapp} onChange={(e) => setV({ ...v, whatsapp: e.target.value })} error={errs.whatsapp} /></div>
        <TextArea label={t('profile.bio')} value={v.bio} maxLength={500} onChange={(e) => setV({ ...v, bio: e.target.value })} error={errs.bio} />
        <button className="btn-ink" disabled={m.isPending}>{m.isPending ? t('common.loading') : t('profile.save')}</button>
      </form></div>
  );
}
export default function Page() { return <Guard><Form /></Guard>; }
