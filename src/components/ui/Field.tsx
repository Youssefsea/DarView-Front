'use client';
import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
function Wrap({ label, error, id, children }: { label: string; error?: string; id: string; children: React.ReactNode }) {
  return (<div><label htmlFor={id} className="label">{label}</label>{children}{error && <p id={`${id}-err`} role="alert" className="text-red-700 text-xs mt-1">{error}</p>}</div>);
}
type P = { label: string; error?: string };
export const TextField = forwardRef<HTMLInputElement, P & InputHTMLAttributes<HTMLInputElement>>(function TextField({ label, error, id, ...r }, ref) {
  const i = id ?? `f-${label}`; return <Wrap label={label} error={error} id={i}><input ref={ref} id={i} aria-invalid={!!error} aria-describedby={error ? `${i}-err` : undefined} className={`field ${error ? 'field-err' : ''}`} {...r} /></Wrap>;
});
export function TextArea({ label, error, id, ...r }: P & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const i = id ?? `f-${label}`; return <Wrap label={label} error={error} id={i}><textarea id={i} rows={4} aria-invalid={!!error} aria-describedby={error ? `${i}-err` : undefined} className={`field resize-y ${error ? 'field-err' : ''}`} {...r} /></Wrap>;
}
export function SelectField({ label, error, id, children, ...r }: P & SelectHTMLAttributes<HTMLSelectElement>) {
  const i = id ?? `f-${label}`; return <Wrap label={label} error={error} id={i}><select id={i} aria-invalid={!!error} aria-describedby={error ? `${i}-err` : undefined} className={`field ${error ? 'field-err' : ''}`} {...r}>{children}</select></Wrap>;
}
