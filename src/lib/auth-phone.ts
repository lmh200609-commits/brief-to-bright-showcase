// Phone-only accounts: the phone number maps to an internal address used solely as the login identifier.
export const PHONE_RE = /^1[3-9]\d{9}$/;
export function normalizePhone(v: string) { return v.replace(/[\s-]/g, "").replace(/^\+?86/, ""); }
export function validPhone(v: string) { return PHONE_RE.test(normalizePhone(v)); }
export function phoneToLogin(v: string) { return `${normalizePhone(v)}@phone.trade-academy.app`; }
export function validPassword(v: string) { return v.length >= 8 && v.length <= 72; }
