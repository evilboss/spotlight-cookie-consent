import { useEffect, useState } from 'react';
import { useConsent } from './ConsentContext';

interface ToggleProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (v: boolean) => void;
}

function Toggle({ id, label, description, checked, disabled, onChange }: ToggleProps) {
  return (
    <label className={`toggle-row${disabled ? ' is-disabled' : ''}`} htmlFor={id}>
      <div className="toggle-text">
        <span className="toggle-label">{label}</span>
        <span className="toggle-desc">{description}</span>
      </div>
      <span className="switch">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange?.(e.target.checked)}
        />
        <span className="slider" aria-hidden="true" />
      </span>
    </label>
  );
}

export default function CookieBanner() {
  const {
    consent,
    bannerOpen,
    hasDecision,
    openBanner,
    closeBanner,
    acceptAll,
    rejectAll,
    updateConsent,
    withdrawConsent,
  } = useConsent();

  const [analytics, setAnalytics] = useState(consent.analytics);
  const [marketing, setMarketing] = useState(consent.marketing);

  // Sync draft toggles with committed state whenever the banner (re)opens.
  useEffect(() => {
    if (bannerOpen) {
      setAnalytics(consent.analytics);
      setMarketing(consent.marketing);
    }
  }, [bannerOpen, consent]);

  if (!bannerOpen) {
    return (
      <button type="button" className="cookie-settings-fab" onClick={openBanner}>
        <span aria-hidden="true">🍪</span> Cookie Settings
      </button>
    );
  }

  return (
    <div className="cookie-banner" role="dialog" aria-modal="false" aria-labelledby="cookie-banner-title">
      <div className="cookie-banner-head">
        <h2 id="cookie-banner-title">Cookie preferences</h2>
        {hasDecision && (
          <button type="button" className="icon-btn" aria-label="Close" onClick={closeBanner}>
            ×
          </button>
        )}
      </div>
      <p className="cookie-banner-intro">
        We use cookies to keep this demo running and — only with your permission — to measure usage
        and personalise ads. You can change your choice at any time.
      </p>

      <div className="toggle-list">
        <Toggle
          id="consent-necessary"
          label="Strictly Necessary"
          description="Required for the site to function. Always on."
          checked
          disabled
        />
        <Toggle
          id="consent-analytics"
          label="Analytics (GA4)"
          description="analytics_storage — anonymous usage measurement."
          checked={analytics}
          onChange={setAnalytics}
        />
        <Toggle
          id="consent-marketing"
          label="Marketing (Ad Storage)"
          description="ad_storage, ad_user_data, ad_personalization."
          checked={marketing}
          onChange={setMarketing}
        />
      </div>

      <div className="cookie-banner-actions">
        <button type="button" className="btn btn-grant" onClick={acceptAll}>
          Accept All
        </button>
        <button type="button" className="btn btn-deny" onClick={rejectAll}>
          Reject All
        </button>
        <button
          type="button"
          className="btn btn-amber"
          onClick={() => updateConsent({ analytics, marketing })}
        >
          Save Selection
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={withdrawConsent}
          disabled={!hasDecision}
          title={hasDecision ? 'Clear saved consent and GA cookies' : 'No saved consent to withdraw'}
        >
          Withdraw Consent
        </button>
      </div>
    </div>
  );
}
