import { useEffect, useState } from 'react';
import { useConsent } from './ConsentContext';

interface CategoryProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

function Category({ id, label, description, checked, onChange }: CategoryProps) {
  return (
    <label className="category" htmlFor={id}>
      <span className="category-text">
        <span className="category-label">{label}</span>
        <span className="category-desc">{description}</span>
      </span>
      <span className="switch">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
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

  if (!bannerOpen) return null;

  return (
    <div className="cookie-panel" role="dialog" aria-modal="false" aria-labelledby="cookie-panel-title">
      <div className="cookie-panel-head">
        <h2 id="cookie-panel-title">Your cookie choices</h2>
        {hasDecision && (
          <button type="button" className="icon-btn" aria-label="Close cookie settings" onClick={closeBanner}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>
      <p className="cookie-panel-intro">
        Necessary cookies keep this demo working. Analytics and marketing cookies are only set if you
        allow them, and you can change this at any time.
      </p>

      <div className="categories">
        <div className="category is-fixed">
          <span className="category-text">
            <span className="category-label">Necessary</span>
            <span className="category-desc">Remembers your cookie choice.</span>
          </span>
          <span className="always-on">Always on</span>
        </div>
        <Category
          id="consent-analytics"
          label="Analytics"
          description="Google Analytics measures how the demo is used."
          checked={analytics}
          onChange={setAnalytics}
        />
        <Category
          id="consent-marketing"
          label="Marketing"
          description="Lets Google use cookies and data for ads."
          checked={marketing}
          onChange={setMarketing}
        />
      </div>

      <div className="cookie-panel-actions">
        <button type="button" className="btn btn-outline" onClick={rejectAll}>
          Reject all
        </button>
        <button type="button" className="btn btn-solid" onClick={acceptAll}>
          Accept all
        </button>
        <button
          type="button"
          className="btn btn-quiet btn-wide"
          onClick={() => updateConsent({ analytics, marketing })}
        >
          Save choices
        </button>
      </div>

      {hasDecision && (
        <button type="button" className="withdraw" onClick={withdrawConsent}>
          Withdraw consent and delete analytics cookies
        </button>
      )}
    </div>
  );
}
