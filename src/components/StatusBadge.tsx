'use client';
import { useI18n } from '@/lib/i18n';
import type { PropertyStatus } from '@/lib/api/types';
const tone: Record<PropertyStatus, string> = { DRAFT: 'border-stone text-graphite', PENDING: 'border-amber-700 text-amber-800 bg-amber-50', APPROVED: 'border-sage text-[#1F6F50] bg-sage/10', REJECTED: 'border-red-700 text-red-700 bg-red-50', ARCHIVED: 'border-stone text-stone' };
export function StatusBadge({ status }: { status: PropertyStatus }) { const { t } = useI18n(); return <span className={`chip ${tone[status]}`}>{t(`status.${status.toLowerCase()}` as never)}</span>; }
