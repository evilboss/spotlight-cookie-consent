/** Brand mark (spotlight + cookie + check-shield), served from /public/brand. */
export default function Logo({ size = 52 }: { size?: number }) {
  return (
    <img
      className="brand-logo"
      src="/brand/logo-mark-128.png"
      width={size}
      height={size}
      alt="Spotlight Cookie Consent logo"
      decoding="async"
    />
  );
}
