import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export const STORAGE_KEY = 'spotlight_cookie_consent';

export interface ConsentState {
  analytics: boolean;
  marketing: boolean;
}

export type ConsentFlag = 'granted' | 'denied';

export interface ConsentModeFlags {
  analytics_storage: ConsentFlag;
  ad_storage: ConsentFlag;
  ad_user_data: ConsentFlag;
  ad_personalization: ConsentFlag;
}

interface ConsentContextValue {
  consent: ConsentState;
  flags: ConsentModeFlags;
  /** Raw JSON currently stored in localStorage (null if nothing saved). */
  storedValue: string | null;
  hasDecision: boolean;
  bannerOpen: boolean;
  openBanner: () => void;
  closeBanner: () => void;
  acceptAll: () => void;
  rejectAll: () => void;
  updateConsent: (next: ConsentState) => void;
  withdrawConsent: () => void;
}

const DENIED: ConsentState = { analytics: false, marketing: false };

const ConsentContext = createContext<ConsentContextValue | null>(null);

/* ----------------------------- helpers ----------------------------- */

function toFlags(state: ConsentState): ConsentModeFlags {
  const a: ConsentFlag = state.analytics ? 'granted' : 'denied';
  const m: ConsentFlag = state.marketing ? 'granted' : 'denied';
  return { analytics_storage: a, ad_storage: m, ad_user_data: m, ad_personalization: m };
}

function readStored(): { raw: string | null; state: ConsentState | null } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { raw: null, state: null };
    const parsed = JSON.parse(raw) as Partial<ConsentState>;
    return {
      raw,
      state: { analytics: parsed.analytics === true, marketing: parsed.marketing === true },
    };
  } catch {
    return { raw: null, state: null };
  }
}

function ensureGtag(): (...args: unknown[]) => void {
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer.push(arguments);
    };
  }
  return window.gtag;
}

/** Push Consent Mode v2 update + custom dataLayer event. */
function emitConsent(state: ConsentState) {
  const gtag = ensureGtag();
  gtag('consent', 'update', toFlags(state));
  window.dataLayer.push({
    event: 'cookie_consent_update',
    consent_analytics: state.analytics,
    consent_marketing: state.marketing,
    consent_source: 'spotlight_cookie_consent',
  });
}

/**
 * Delete client-writable Google Analytics (_ga, _ga_*) and/or Google Ads (_gcl_*)
 * cookies on the current host and every parent-domain variant (with and without
 * leading dot), at path "/".
 * HttpOnly cookies cannot be removed from JS — GA/GCL cookies are not HttpOnly.
 */
function clearConsentCookies(options: { analytics: boolean; marketing: boolean }) {
  if (!options.analytics && !options.marketing) return;

  const names = document.cookie
    .split(';')
    .map((c) => c.split('=')[0]?.trim())
    .filter((n): n is string => {
      if (!n) return false;
      if (options.analytics && (n === '_ga' || n.startsWith('_ga_'))) return true;
      if (options.marketing && n.startsWith('_gcl_')) return true;
      return false;
    });
  if (names.length === 0) return;

  const host = window.location.hostname;
  const parts = host.split('.');
  const domains = new Set<string>(['']); // '' => host-only cookie
  for (let i = 0; i < parts.length - 1 || i === 0; i++) {
    const d = parts.slice(i).join('.');
    if (!d) continue;
    domains.add(d);
    domains.add('.' + d);
  }

  const expires = 'Thu, 01 Jan 1970 00:00:00 GMT';
  names.forEach((name) => {
    domains.forEach((domain) => {
      const domainAttr = domain ? `; domain=${domain}` : '';
      document.cookie = `${name}=; expires=${expires}; max-age=0; path=/${domainAttr}`;
    });
  });
}

/* ----------------------------- provider ----------------------------- */

export function ConsentProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(readStored, []);
  const [consent, setConsent] = useState<ConsentState>(initial.state ?? DENIED);
  const [storedValue, setStoredValue] = useState<string | null>(initial.raw);
  const [bannerOpen, setBannerOpen] = useState<boolean>(initial.state === null);

  const commit = useCallback((next: ConsentState) => {
    const raw = JSON.stringify({ ...next, updatedAt: new Date().toISOString() });
    try {
      window.localStorage.setItem(STORAGE_KEY, raw);
    } catch {
      /* storage unavailable — still update in-memory + Consent Mode */
    }
    clearConsentCookies({ analytics: !next.analytics, marketing: !next.marketing });
    setConsent(next);
    setStoredValue(raw);
    emitConsent(next);
    setBannerOpen(false);
  }, []);

  const acceptAll = useCallback(() => commit({ analytics: true, marketing: true }), [commit]);
  const rejectAll = useCallback(() => commit({ analytics: false, marketing: false }), [commit]);
  const updateConsent = useCallback((next: ConsentState) => commit(next), [commit]);

  const withdrawConsent = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    clearConsentCookies({ analytics: true, marketing: true });
    setConsent(DENIED);
    setStoredValue(null);
    emitConsent(DENIED);
    setBannerOpen(true);
  }, []);

  const value = useMemo<ConsentContextValue>(
    () => ({
      consent,
      flags: toFlags(consent),
      storedValue,
      hasDecision: storedValue !== null,
      bannerOpen,
      openBanner: () => setBannerOpen(true),
      closeBanner: () => setBannerOpen(false),
      acceptAll,
      rejectAll,
      updateConsent,
      withdrawConsent,
    }),
    [consent, storedValue, bannerOpen, acceptAll, rejectAll, updateConsent, withdrawConsent]
  );

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useConsent(): ConsentContextValue {
  const ctx = useContext(ConsentContext);
  if (!ctx) throw new Error('useConsent must be used within <ConsentProvider>');
  return ctx;
}
