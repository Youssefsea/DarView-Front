// Mirrors the backend patchSchema in users.routes.ts (name 2-80, phone/whatsapp 7-15 digits, bio max 500).
export function validateProfile(v: { name: string; phone: string; whatsapp: string; bio: string }): Record<string, string> {
  const e: Record<string, string> = {};
  const name = v.name.trim();
  if (name.length < 2) e.name = 'auth.required'; else if (name.length > 80) e.name = 'form.tooLong';
  if (!/^\+\d{8,15}$/.test(v.phone)) e.phone = 'auth.badPhone';
  if (v.whatsapp && !/^\+\d{8,15}$/.test(v.whatsapp)) e.whatsapp = 'auth.badPhone';
  if (v.bio.length > 500) e.bio = 'form.tooLong';
  return e;
}
