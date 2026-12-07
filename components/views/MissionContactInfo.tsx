import ExternalLinkIcon from "@/components/govuk/ExternalLinkIcon";

type MissionContactInfoProps = {
  name: string;
  email?: string | null;
  phone?: string | null;
  fax?: string | null;
  physicalAddress?: string | null;
  postalAddress?: string | null;
  websiteUrl?: string | null;
  mapUrl?: string | null;
};

function safeExternalUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function phoneNumbers(value?: string | null) {
  return (value || "").split(/[;,|\n]+|\s+\/\s+/).map((number) => number.trim()).filter(Boolean);
}

export default function MissionContactInfo({
  name,
  email,
  phone,
  fax,
  physicalAddress,
  postalAddress,
  websiteUrl,
  mapUrl,
}: MissionContactInfoProps) {
  const safeWebsite = safeExternalUrl(websiteUrl);
  const safeMap = safeExternalUrl(mapUrl);
  const hasContact = Boolean(email || phone || fax || physicalAddress || postalAddress || safeWebsite || safeMap);
  const mapHref = safeMap || (physicalAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, physicalAddress].join(", "))}`
    : null);

  return (
    <section id="mission-contact" className="govuk-!-margin-top-6 govuk-!-margin-bottom-6" aria-labelledby="mission-contact-heading">
      <h2 id="mission-contact-heading" className="govuk-heading-m">Contact this mission</h2>
      {hasContact ? <dl className="govuk-summary-list">
        {email && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Email</dt><dd className="govuk-summary-list__value"><a className="govuk-link" href={`mailto:${email}`}>{email}</a></dd></div>}
        {phone && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Telephone</dt><dd className="govuk-summary-list__value">{phoneNumbers(phone).map((number, index) => <span key={`${number}-${index}`}>{index > 0 && <><br /><span className="govuk-visually-hidden">Additional telephone number: </span></>}<a className="govuk-link" href={`tel:${number.replace(/[^+\d]/g, "")}`}>{number}</a></span>)}</dd></div>}
        {fax && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Fax</dt><dd className="govuk-summary-list__value">{fax}</dd></div>}
        {physicalAddress && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Street address</dt><dd className="govuk-summary-list__value">{physicalAddress}</dd></div>}
        {postalAddress && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Postal address</dt><dd className="govuk-summary-list__value">{postalAddress}</dd></div>}
        {safeWebsite && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Official website</dt><dd className="govuk-summary-list__value"><a className="govuk-link" href={safeWebsite} target="_blank" rel="noopener noreferrer">{websiteUrl}<ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span></a></dd></div>}
        {mapHref && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Map</dt><dd className="govuk-summary-list__value"><a className="govuk-link" href={mapHref} target="_blank" rel="noopener noreferrer">View location<ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span></a></dd></div>}
      </dl> : <p className="govuk-body">Contact details have not been provided for this mission.</p>}
    </section>
  );
}
