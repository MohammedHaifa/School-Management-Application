export const DEFAULT_LETTERHEAD = {
  showLogo: true,
  showName: true,
  showCaption: true,
  showAddress: true,
  showPhone: true,
  showEmail: true,
  extraLine: "",
  logoPosition: "left",
  footerText: "This is a computer-generated document.",
  showSignatures: false,
  leftSignatureLabel: "Accountant",
  rightSignatureLabel: "Principal",
};

export function normalizeLetterhead(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const bool = (key, fallback) => (typeof src[key] === "boolean" ? src[key] : fallback);
  const str = (key, fallback) => (typeof src[key] === "string" ? src[key] : fallback);

  return {
    showLogo: bool("showLogo", DEFAULT_LETTERHEAD.showLogo),
    showName: bool("showName", DEFAULT_LETTERHEAD.showName),
    showCaption: bool("showCaption", DEFAULT_LETTERHEAD.showCaption),
    showAddress: bool("showAddress", DEFAULT_LETTERHEAD.showAddress),
    showPhone: bool("showPhone", DEFAULT_LETTERHEAD.showPhone),
    showEmail: bool("showEmail", DEFAULT_LETTERHEAD.showEmail),
    extraLine: str("extraLine", DEFAULT_LETTERHEAD.extraLine).slice(0, 160),
    logoPosition: src.logoPosition === "center" ? "center" : "left",
    footerText: str("footerText", DEFAULT_LETTERHEAD.footerText).slice(0, 240),
    showSignatures: bool("showSignatures", DEFAULT_LETTERHEAD.showSignatures),
    leftSignatureLabel: str("leftSignatureLabel", DEFAULT_LETTERHEAD.leftSignatureLabel).slice(0, 40),
    rightSignatureLabel: str("rightSignatureLabel", DEFAULT_LETTERHEAD.rightSignatureLabel).slice(0, 40),
  };
}

export function schoolIdentityFromTenant(tenant) {
  if (!tenant) return null;
  return {
    schoolName: tenant.schoolName || "",
    logo: tenant.logo || null,
    caption: tenant.caption || null,
    contactPhone: tenant.contactPhone || null,
    contactEmail: tenant.contactEmail || null,
    contactAddress: tenant.contactAddress || null,
  };
}
