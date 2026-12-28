/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GTM_ID?: string;
  readonly VITE_COOKIEBOT_ID?: string;
  readonly VITE_CALENDLY_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  dataLayer: unknown[];
  gtag: (...args: unknown[]) => void;
  Cookiebot?: {
    consent: {
      necessary: boolean;
      preferences: boolean;
      statistics: boolean;
      marketing: boolean;
      stamp: string;
    };
    renew: () => void;
    withdraw: () => void;
    submitCustomConsent: (
      optinPreferences: boolean,
      optinStatistics: boolean,
      optinMarketing: boolean
    ) => void;
  };
}
