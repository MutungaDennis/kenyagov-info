"use client";

import Link from "next/link";
import { useState, useEffect, useMemo } from "react";
import { useParams } from "next/navigation";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import PageContents from "@/components/site/PageContents";
import InstitutionLinkedText, {
  buildInstitutionMatcher,
  type InstitutionRecord,
} from "@/components/site/InstitutionLinkedText";
import LinkedBiography from "@/components/site/LinkedBiography";
import { createBrowserClientAsync } from "@/lib/supabase/client";
import {
  displayName,
  displayNameWithTitles,
  formatQualification,
  formatRoleHeadline,
  formatTermRange,
  isHansardEligible,
  isRoleCurrent,
  parseAcademicQualifications,
  resolvePrimaryRole,
  sortRolesChronologically,
  type LeaderRoleLike,
} from "@/lib/leaders/display";
import {
  parseSocialLinks,
  socialPlatformLabel,
} from "@/lib/leaders/titles-social";

type LeaderRole = LeaderRoleLike & {
  id: string;
  institution_id?: string | number | null;
  title: string | null;
  organization: string | null;
  constituency: string | null;
  county: string | null;
  ward: string | null;
  party: string | null;
  term_start_date: string | null;
  term_end_date: string | null;
  status: string | null;
  official_email: string | null;
  office_location: string | null;
  committees: unknown[] | null;
};

type Leader = {
  id: string;
  slug: string;
  title: string | null;
  first_name: string | null;
  other_names: string | null;
  surname: string | null;
  full_name: string | null;
  name_titles?: unknown;
  national_honours?: unknown;
  gender: string | null;
  date_of_birth: string | null;
  bio: string | null;
  image_url: string | null;
  official_website: string | null;
  social_media: unknown;
  contact_email: string | null;
  phone: string | null;
  category: string | null;
  sub_category: string | null;
  level: string | null;
  current_party: string | null;
  current_organization: string | null;
  current_county: string | null;
  current_constituency: string | null;
  academic_qualifications?: unknown;
  education?: string | null;
  profile_visibility?: Record<string, boolean> | null;
  is_active: boolean;
  status: string;
  created_at?: string | null;
  updated_at?: string | null;
  leader_roles: LeaderRole[] | null;
};

/** Client profile UI — existence is enforced by the server page (real HTTP 404). */
export default function PersonProfileClient({
  institutions = [],
}: {
  institutions?: InstitutionRecord[];
}) {
  const params = useParams();
  const slug = params.slug as string;
  const institutionMatcher = useMemo(
    () => buildInstitutionMatcher(institutions),
    [institutions],
  );

  const [person, setPerson] = useState<Leader | null>(null);
  const [globalVisibility, setGlobalVisibility] = useState<Record<string, Record<string, boolean>>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Hide portrait if URL is missing/moved (broken image). */
  const [portraitFailed, setPortraitFailed] = useState(false);

  useEffect(() => {
    const fetchPerson = async () => {
      if (!slug) return;

      try {
        const supabase = await createBrowserClientAsync();
        const { data: visibilityRows } = await supabase
          .from("official_profile_visibility_settings")
          .select("scope, visibility");
        if (visibilityRows) {
          const nextVisibility: Record<string, Record<string, boolean>> = {};
          for (const row of visibilityRows) nextVisibility[row.scope] = row.visibility || {};
          setGlobalVisibility(nextVisibility);
        }

        // 1. Try fetching from leaders table
        const { data: leaderData, error: leaderError } = await supabase
          .from("leaders")
          .select(
            `
            *,
            leader_roles!leader_roles_leader_id_fkey (
              id, title, organization, institution_id, constituency, county, ward, party,
              term_start_date, term_end_date, status, official_email,
              office_location, committees, display_priority
            )
          `
          )
          .eq("slug", slug)
          .maybeSingle();

        // Handle potential schema mismatches gracefully
        if (leaderError && /name_titles|national_honours|column|schema/i.test(leaderError.message || "")) {
          const { data: fallbackData } = await supabase
            .from("leaders")
            .select(
              `
              id, slug, first_name, other_names, surname, full_name, title,
              category, bio, current_organization, current_constituency,
              current_county, current_party, is_active, status, created_at, updated_at,
              leader_roles (
                id, title, organization, institution_id, constituency, county, ward, party,
                term_start_date, term_end_date, status, official_email,
                office_location, committees, display_priority
              )
            `
            )
            .eq("slug", slug)
            .maybeSingle();
            
          if (fallbackData) {
            setPerson(fallbackData as Leader);
            setPortraitFailed(false);
            setIsLoading(false);
            return;
          }
        } else if (leaderData) {
          setPerson(leaderData as Leader);
          setPortraitFailed(false);
          setIsLoading(false);
          return;
        }

        // 2. If not found in leaders, try fetching from mcas table (published only)
        const { data: mcaData, error: mcaError } = await supabase
          .from("mcas")
          .select(`
            id, slug, first_name, other_names, surname, gender, education_level,
            seat_type, nomination_category, assembly_role, status, term_start_date, term_end_date,
            official_email, ward_office_location, committees, bio, image_url, phone, social_media,
            created_at, updated_at,
            counties (name),
            wards (name),
            political_parties (name, abbreviation)
          `)
          .eq("slug", slug)
          .neq("status", "Unpublished")
          .maybeSingle();

        if (mcaData) {
          // ✅ Safely extract first element if Supabase returns an array, otherwise use the object
          const countyObj = Array.isArray(mcaData.counties) ? mcaData.counties[0] : mcaData.counties;
          const wardObj = Array.isArray(mcaData.wards) ? mcaData.wards[0] : mcaData.wards;
          const partyObj = Array.isArray(mcaData.political_parties) ? mcaData.political_parties[0] : mcaData.political_parties;

          const rawCountyName = countyObj?.name || "";
          const cleanCountyName = rawCountyName.replace(/\s+County$/i, "").trim();
          const wardName = wardObj?.name || (mcaData.seat_type === 'Nominated' ? 'County-wide' : "");
          const partyName = partyObj?.abbreviation || partyObj?.name || "";
          const roleTitle = mcaData.assembly_role || "Member of County Assembly";
          const orgName = cleanCountyName ? `${cleanCountyName} County Assembly` : null;

          const mappedMCA: Leader = {
            id: mcaData.id,
            slug: mcaData.slug,
            first_name: mcaData.first_name,
            other_names: mcaData.other_names || null,
            surname: mcaData.surname,
            full_name: `${mcaData.first_name} ${mcaData.surname}`.trim(),
            title: roleTitle,
            name_titles: null,
            national_honours: null,
            gender: mcaData.gender || null,
            date_of_birth: null,
            bio: mcaData.bio || null,
            image_url: mcaData.image_url || null,
            official_website: null,
            social_media: mcaData.social_media || null,
            created_at: mcaData.created_at || null,
            updated_at: mcaData.updated_at || null,
            contact_email: mcaData.official_email || null,
            phone: mcaData.phone || null,
            category: "Member of County Assembly",
            sub_category: mcaData.nomination_category || (mcaData.seat_type === 'Nominated' ? 'Nominated' : null),
            level: "county",
            current_party: partyName || null,
            current_organization: orgName,
            current_county: rawCountyName || null,
            current_constituency: wardName || null,
            academic_qualifications: mcaData.education_level ? [{ degree: mcaData.education_level }] : null,
            education: mcaData.education_level || null,
            is_active: mcaData.status === 'Active',
            status: mcaData.status || 'Active',
            leader_roles: [{
              id: mcaData.id,
              title: roleTitle,
              organization: orgName,
              constituency: wardName || null,
              county: rawCountyName || null,
              ward: wardObj?.name || null,
              party: partyName || null,
              term_start_date: mcaData.term_start_date,
              term_end_date: mcaData.term_end_date,
              status: mcaData.status || 'Active',
              official_email: mcaData.official_email || null,
              office_location: mcaData.ward_office_location || null,
              committees: mcaData.committees || [],
              display_priority: null,
            }],
          };

          setPerson(mappedMCA);
          setPortraitFailed(false);
          setIsLoading(false);
          return;
        }

        // If neither found
        throw new Error("Not found");

      } catch (err: unknown) {
        console.error("Error fetching person:", err);
        setError("Failed to load profile.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchPerson();
  }, [slug]);

  if (isLoading) {
    return (
      <div className="govuk-width-container">
        <main className="govuk-main-wrapper">
          <p className="govuk-body">Loading profile...</p>
        </main>
      </div>
    );
  }

  if (error || !person) {
    return (
      <div className="govuk-width-container">
        <GovUKBreadcrumbs
          items={[
            { text: "Home", href: "/" },
            { text: "Government", href: "/government" },
            { text: "People", href: "/government/people" },
          ]}
        />
        <main className="govuk-main-wrapper">
          <h1 className="govuk-heading-xl">Page not found</h1>
          <p className="govuk-body">
            The official you are looking for does not exist or has been removed.
          </p>
          <Link href="/government/people" className="govuk-link">
            Return to all government officials
          </Link>
        </main>
      </div>
    );
  }

  const plainName = displayName(person);
  const publicName = displayNameWithTitles(person);
  const roles = sortRolesChronologically(person.leader_roles);
  const primary = resolvePrimaryRole(person.leader_roles);

  const primaryRole = primary.role;
  const profileRoleTitle = (primaryRole?.title || person.title || "").toLowerCase();
  const cohortScope = profileRoleTitle.includes("member of parliament") || /^(mp|m\.p\.?)(\s|$)/i.test(profileRoleTitle)
    ? "mps"
    : profileRoleTitle.includes("senator")
      ? "senators"
      : profileRoleTitle.includes("governor")
        ? "governors"
        : profileRoleTitle.includes("woman representative")
          ? "women_representatives"
          : null;
  const effectiveVisibility = {
    ...(globalVisibility.all_officials || {}),
    ...(person.level?.toLowerCase() === "national" || ["mps", "senators"].includes(cohortScope || "")
      ? globalVisibility.national_officials || {}
      : {}),
    ...(cohortScope ? globalVisibility[cohortScope] || {} : {}),
    ...(person.profile_visibility || {}),
  };
  const isVisible = (field: string) => effectiveVisibility[field] !== false;
  
  // 1. Enhanced Role Title: Automatically append seat details for elected reps to avoid redundancy
  let displayRoleTitle = primaryRole?.title || person.title || person.category || "Government official";
  const titleLower = (primaryRole?.title || "").toLowerCase();

  if (titleLower === "member of parliament" && primaryRole?.constituency) {
    const constName = primaryRole.constituency.toLowerCase().includes("constituency") 
      ? primaryRole.constituency 
      : `${primaryRole.constituency} Constituency`;
    displayRoleTitle = `Member of Parliament for ${constName}`;
  } else if (titleLower === "senator" && primaryRole?.county) {
    const countyName = primaryRole.county.toLowerCase().includes("county") ? primaryRole.county : `${primaryRole.county} County`;
    displayRoleTitle = `Senator for ${countyName}`;
  } else if (titleLower.includes("member of county assembly")) {
    // Graceful handling for Nominated MCAs who represent the whole county
    if (primaryRole?.ward && primaryRole.ward !== "County-wide") {
      const wardName = primaryRole.ward.toLowerCase().includes("ward") ? primaryRole.ward : `${primaryRole.ward} Ward`;
      displayRoleTitle = `Member of County Assembly for ${wardName}`;
    } else {
      const countyName = primaryRole?.county?.toLowerCase().includes("county") ? primaryRole?.county : `${primaryRole?.county} County`;
      displayRoleTitle = `Nominated Member of County Assembly, ${countyName}`;
    }
  } else if (titleLower === "governor" && primaryRole?.county) {
    const countyName = primaryRole.county.toLowerCase().includes("county") ? primaryRole.county : `${primaryRole.county} County`;
    displayRoleTitle = `Governor of ${countyName}`;
  } else if (titleLower === "woman representative" && primaryRole?.county) {
    const countyName = primaryRole.county.toLowerCase().includes("county") ? primaryRole.county : `${primaryRole.county} County`;
    displayRoleTitle = `Woman Representative for ${countyName}`;
  }

  const primaryInstitutionName = primaryRole?.institution_id
    ? institutionMatcher.termsById.get(String(primaryRole.institution_id))?.label
    : null;
  const orgName =
    primaryRole?.organization ||
    (primary.isCurrent ? person.current_organization : null) ||
    primaryInstitutionName ||
    (!primaryRole ? person.current_organization : null) ||
    null;
  const party = primaryRole
    ? primaryRole.party || null
    : person.current_party || null;
  
  // 2. Hide redundant geographic details for elected representatives (since they are now in the title)
  const electedTitles = ["member of parliament", "senator", "member of county assembly", "governor", "woman representative", "county woman representative"];
  const isElectedRep = electedTitles.some(title => titleLower.includes(title));

  const showConstituency = Boolean(primaryRole?.constituency && !isElectedRep);
  const showCounty = Boolean(primaryRole?.county && !isElectedRep);
  const showWard = Boolean(primaryRole?.ward && !isElectedRep);
  
  // ✅ Use optional chaining to satisfy strict null checks
  const termLabel = formatTermRange(primaryRole?.term_start_date ?? null, primaryRole?.term_end_date ?? null) || "";

  const socialLinks = parseSocialLinks(person.social_media);
  const committees = (primaryRole?.committees || []) as unknown[];
  const qualifications = parseAcademicQualifications(
    person.academic_qualifications ?? person.education
  );

  const showHansard = isVisible("hansard_contributions") && isHansardEligible(
    person.leader_roles,
    primaryRole?.title || person.title
  );

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return null;
    const date = new Date(dateStr.slice(0, 10) + "T12:00:00");
    return date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const otherActiveRoles = roles.filter((r) => {
    if (!primaryRole) return false;
    if (r === primaryRole) return false;
    if (r.id && primaryRole.id && r.id === primaryRole.id) return false;
    return isRoleCurrent(r);
  });

  // Check if we actually need to show the summary list (only if there are non-redundant extra details)
  const hasExtraDetails = isVisible("key_details") && Boolean(
    (isVisible("party") && party) || showConstituency || showCounty || showWard || person.level || person.sub_category
  );
  const hasContact = Boolean(
    (isVisible("contact") && (
      person.contact_email || person.phone || person.official_website ||
      primaryRole?.official_email || primaryRole?.office_location
    )) || socialLinks.length > 0,
  );

  const contentsItems: { href: string; text: string }[] = [];
  if (person.bio && isVisible("biography")) contentsItems.push({ href: "#biography", text: "Biography" });
  if (hasExtraDetails) {
    contentsItems.push({ href: "#key-details", text: "Key details" });
  }
  if (isVisible("positions") && otherActiveRoles.length > 0) {
    contentsItems.push({
      href: "#other-current-roles",
      text: "Other current roles",
    });
  }
  if (isVisible("positions") && roles.length > 0) {
    contentsItems.push({ href: "#positions-held", text: "Positions held" });
  }
  if (isVisible("qualifications") && qualifications.length > 0) {
    contentsItems.push({
      href: "#academic-qualifications",
      text: "Academic qualifications",
    });
  }
  if (isVisible("committees") && committees.length > 0) {
    contentsItems.push({
      href: "#committee-memberships",
      text: "Committee memberships",
    });
  }
  if (hasContact) contentsItems.push({ href: "#contact", text: "Contact" });
  if (showHansard) {
    contentsItems.push({
      href: "#parliamentary-contributions",
      text: "Parliamentary contributions",
    });
  }

  const showPortrait = Boolean(person.image_url?.trim() && !portraitFailed);

  return (
    <>
      <GovUKBreadcrumbs
        items={[
          { text: "Home", href: "/" },
          { text: "Government", href: "/government" },
          { text: "People", href: "/government/people" },
          { text: plainName, href: `/government/people/${person.slug}` },
        ]}
      />

      <div className="govuk-width-container">
        <main className="govuk-main-wrapper" id="main-content" role="main">
          <div className="govuk-grid-row">
            {/* Portrait + Contents (left on desktop; stacks above main content on mobile) */}
            <div className="govuk-grid-column-one-third">
              {showPortrait && (
                <div className="app-person-portrait">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={person.image_url!.trim()}
                    alt={`Portrait of ${publicName}`}
                    className="app-person-portrait__img"
                    loading="lazy"
                    decoding="async"
                    onError={() => setPortraitFailed(true)}
                  />
                </div>
              )}
              <PageContents items={contentsItems} title="Contents" />
            </div>

            <div className="govuk-grid-column-two-thirds">
              {/* 1. Name and Prominent Role */}
              <h1 className="govuk-heading-xl govuk-!-margin-bottom-2">
                {publicName}
              </h1>
              {(person.created_at || person.updated_at) && (
                <p className="govuk-body-s govuk-!-color-grey govuk-!-margin-bottom-4">
                  {person.created_at ? `Profile created ${formatDate(person.created_at)}` : null}
                  {person.created_at && person.updated_at ? " · " : null}
                  {person.updated_at ? `Last updated ${formatDate(person.updated_at)}` : null}
                </p>
              )}

              <p className="govuk-body-l govuk-!-font-weight-bold govuk-!-margin-bottom-1">
                {primary.isCurrent ? (
                  <>{displayRoleTitle}</>
                ) : (
                  <>
                    <span className="govuk-caption-l govuk-!-margin-bottom-1">Last position held</span>
                    <br />
                    {displayRoleTitle}
                  </>
                )}
              </p>

              {orgName && (
                <p className="govuk-body govuk-!-margin-bottom-6">
                  <InstitutionLinkedText
                    text={orgName}
                    institutionId={primaryRole?.institution_id}
                    matcher={institutionMatcher}
                  />
                  {termLabel && (
                    <span className="govuk-hint">
                      {" "}· {primary.isCurrent ? "Serving" : "Served"} {termLabel}
                    </span>
                  )}
                </p>
              )}

              {!orgName && <div className="govuk-!-margin-bottom-6" />}

              {/* 2. Biography */}
              {person.bio && isVisible("biography") && (
                <section id="biography" aria-labelledby="biography-heading">
                  <h2 id="biography-heading" className="govuk-heading-m">
                    Biography
                  </h2>
                  <LinkedBiography text={person.bio} />
                </section>
              )}

              {/* Separator before Key Details and subsequent sections */}
              {(hasExtraDetails ||
                (isVisible("positions") && otherActiveRoles.length > 0) ||
                (isVisible("positions") && roles.length > 0)) && (
                <hr className="govuk-section-break govuk-section-break--l govuk-section-break--visible govuk-!-margin-top-6 govuk-!-margin-bottom-6" />
              )}

              {/* 3. Key Details */}
              {hasExtraDetails && (
                <section
                  id="key-details"
                  className="govuk-!-margin-bottom-6"
                  aria-labelledby="key-details-heading"
                >
                  <h2 id="key-details-heading" className="govuk-heading-m">
                    Key details
                  </h2>
                  <dl className="govuk-summary-list">
                    {isVisible("party") && party && (
                      <div className="govuk-summary-list__row">
                        <dt className="govuk-summary-list__key">Political party</dt>
                        <dd className="govuk-summary-list__value">{party}</dd>
                      </div>
                    )}
                    {person.sub_category && (
                      <div className="govuk-summary-list__row">
                        <dt className="govuk-summary-list__key">Category</dt>
                        <dd className="govuk-summary-list__value">{person.sub_category}</dd>
                      </div>
                    )}
                    {showConstituency && (
                      <div className="govuk-summary-list__row">
                        <dt className="govuk-summary-list__key">Constituency</dt>
                        <dd className="govuk-summary-list__value">{primaryRole?.constituency}</dd>
                      </div>
                    )}
                    {showCounty && (
                      <div className="govuk-summary-list__row">
                        <dt className="govuk-summary-list__key">County</dt>
                        <dd className="govuk-summary-list__value">{primaryRole?.county}</dd>
                      </div>
                    )}
                    {showWard && (
                      <div className="govuk-summary-list__row">
                        <dt className="govuk-summary-list__key">Ward</dt>
                        <dd className="govuk-summary-list__value">{primaryRole?.ward}</dd>
                      </div>
                    )}
                    {person.level && (
                      <div className="govuk-summary-list__row">
                        <dt className="govuk-summary-list__key">Level</dt>
                        <dd className="govuk-summary-list__value">{person.level}</dd>
                      </div>
                    )}
                  </dl>
                </section>
              )}

              {/* 4. Other Current Roles */}
              {isVisible("positions") && otherActiveRoles.length > 0 && (
                <section
                  id="other-current-roles"
                  className="govuk-!-margin-bottom-6"
                  aria-labelledby="other-current-roles-heading"
                >
                  <h2
                    id="other-current-roles-heading"
                    className="govuk-heading-m"
                  >
                    Other current roles
                  </h2>
                  <div className="govuk-inset-text govuk-!-margin-top-0">
                    <ul className="govuk-list govuk-list--bullet govuk-!-margin-bottom-0">
                      {otherActiveRoles.map((r, i) => {
                        const roleHeadline = formatRoleHeadline(r);
                        const institutionName = !r.organization && r.institution_id
                          ? institutionMatcher.termsById.get(String(r.institution_id))?.label
                          : null;
                        return (
                        <li key={r.id ? `${r.id}-${i}` : `active-role-${i}`}>
                          <InstitutionLinkedText
                            text={institutionName ? `${roleHeadline} — ${institutionName}` : roleHeadline}
                            matcher={institutionMatcher}
                          />
                          {formatTermRange(r.term_start_date, r.term_end_date)
                            ? ` (${formatTermRange(r.term_start_date, r.term_end_date)})`
                            : ""}
                        </li>
                        );
                      })}
                    </ul>
                  </div>
                </section>
              )}

              {/* 5. Positions Held (Table) */}
              {isVisible("positions") && roles.length > 0 && (
                <section
                  id="positions-held"
                  aria-labelledby="positions-held-heading"
                >
                  <h2
                    id="positions-held-heading"
                    className="govuk-heading-m govuk-!-margin-top-8"
                  >
                    Positions held
                  </h2>
                  <p className="govuk-body">
                    Positions held in government, including concurrent offices and
                    moves from one role to another over time.
                  </p>
                  <div className="govuk-table-wrapper">
                    <table className="govuk-table">
                      <thead className="govuk-table__head">
                        <tr className="govuk-table__row">
                          <th className="govuk-table__header" scope="col">
                            Position
                          </th>
                          <th className="govuk-table__header" scope="col">
                            Organisation / seat
                          </th>
                          <th className="govuk-table__header" scope="col">
                            Term
                          </th>
                          <th className="govuk-table__header" scope="col">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="govuk-table__body">
                        {roles.map((role, i) => (
                          <tr
                            key={role.id ? `${role.id}-${i}` : `role-row-${i}`}
                            className="govuk-table__row"
                          >
                            <td className="govuk-table__cell">
                              <strong>{role.title || "—"}</strong>
                              {isVisible("party") && role.party && (
                                <div className="govuk-hint govuk-!-margin-bottom-0">
                                  {role.party}
                                </div>
                              )}
                            </td>
                            <td className="govuk-table__cell">
                              <InstitutionLinkedText
                                text={[
                                  role.organization || (role.institution_id
                                    ? institutionMatcher.termsById.get(String(role.institution_id))?.label
                                    : null),
                                  role.constituency,
                                  role.county,
                                  role.ward,
                                ]
                                  .filter(Boolean)
                                  .join(" · ") || "—"}
                                matcher={institutionMatcher}
                              />
                            </td>
                            <td className="govuk-table__cell">
                              {formatTermRange(
                                role.term_start_date,
                                role.term_end_date
                              ) || "—"}
                            </td>
                            <td className="govuk-table__cell">
                              <span
                                className={`govuk-tag ${
                                  !role.term_end_date
                                    ? "govuk-tag--green"
                                    : "govuk-tag--grey"
                                }`}
                              >
                                {role.status ||
                                  (role.term_end_date ? "Ended" : "Active")}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* 6. Academic Qualifications */}
              {isVisible("qualifications") && qualifications.length > 0 && (
                <section
                  id="academic-qualifications"
                  aria-labelledby="academic-qualifications-heading"
                >
                  <h2
                    id="academic-qualifications-heading"
                    className="govuk-heading-m govuk-!-margin-top-8"
                  >
                    Academic qualifications
                  </h2>
                  <ul className="govuk-list govuk-list--bullet">
                    {qualifications.map((q, index) => (
                      <li key={index}>{formatQualification(q)}</li>
                    ))}
                  </ul>
                </section>
              )}

              {/* 7. Committee Memberships */}
              {isVisible("committees") && committees.length > 0 && (
                <section
                  id="committee-memberships"
                  aria-labelledby="committee-memberships-heading"
                >
                  <h2
                    id="committee-memberships-heading"
                    className="govuk-heading-m govuk-!-margin-top-8"
                  >
                    Committee memberships
                  </h2>
                  <ul className="govuk-list govuk-list--bullet">
                    {committees.map((committee: unknown, index: number) => (
                      <li key={index}>
                        {typeof committee === "string"
                          ? committee
                          : committee &&
                            typeof committee === "object" &&
                            ("name" in committee || "title" in committee)
                          ? String(
                              (committee as { name?: string; title?: string })
                                .name ||
                                (committee as { title?: string }).title ||
                                "Unnamed committee"
                            )
                          : "Unnamed committee"}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* 8. Contact */}
              {hasContact && (
                <section id="contact" aria-labelledby="contact-heading">
                  <h2
                    id="contact-heading"
                    className="govuk-heading-m govuk-!-margin-top-8"
                  >
                    Contact
                  </h2>
                  <dl className="govuk-summary-list">
                    {(primaryRole?.official_email || person.contact_email) && (
                      <div className="govuk-summary-list__row">
                        <dt className="govuk-summary-list__key">Email</dt>
                        <dd className="govuk-summary-list__value">
                          <a
                            href={`mailto:${primaryRole?.official_email || person.contact_email}`}
                            className="govuk-link"
                          >
                            {primaryRole?.official_email || person.contact_email}
                          </a>
                        </dd>
                      </div>
                    )}
                    {person.phone && (
                      <div className="govuk-summary-list__row">
                        <dt className="govuk-summary-list__key">Phone</dt>
                        <dd className="govuk-summary-list__value">
                          <a href={`tel:${person.phone}`} className="govuk-link">
                            {person.phone}
                          </a>
                        </dd>
                      </div>
                    )}
                    {primaryRole?.office_location && (
                      <div className="govuk-summary-list__row">
                        <dt className="govuk-summary-list__key">Office location</dt>
                        <dd className="govuk-summary-list__value">
                          {primaryRole.office_location}
                        </dd>
                      </div>
                    )}
                    {person.official_website && (
                      <div className="govuk-summary-list__row">
                        <dt className="govuk-summary-list__key">Website</dt>
                        <dd className="govuk-summary-list__value">
                          <a
                            href={person.official_website}
                            target="_blank"
                            rel="noreferrer"
                            className="govuk-link"
                          >
                            {person.official_website}
                          </a>
                        </dd>
                      </div>
                    )}
                    {socialLinks.map((link) => (
                      <div
                        className="govuk-summary-list__row"
                        key={`${link.platform}-${link.url}`}
                      >
                        <dt className="govuk-summary-list__key">
                          {socialPlatformLabel(link.platform)}
                        </dt>
                        <dd className="govuk-summary-list__value">
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="govuk-link"
                          >
                            {link.url.replace(/^https?:\/\//, "")}
                          </a>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {showHansard && (
                <section
                  id="parliamentary-contributions"
                  className="govuk-!-margin-top-8"
                  aria-labelledby="parliamentary-contributions-heading"
                >
                  <h2
                    id="parliamentary-contributions-heading"
                    className="govuk-heading-m"
                  >
                    Parliamentary contributions
                  </h2>
                  <p className="govuk-body">
                    <Link
                      href={`/government/legislature/hansard/member/${person.slug}`}
                      className="govuk-link"
                    >
                      View Hansard contributions
                    </Link>
                  </p>
                </section>
              )}
            </div>
          </div>
        </main>
      </div>

      <style jsx>{`
        /* Phone: full-width portrait on top, Contents below (natural stack).
           Tablet/desktop: compact portrait in the left column. */
        .app-person-portrait {
          margin-bottom: 15px;
          max-width: 100%;
        }
        .app-person-portrait__img {
          display: block;
          width: 100%;
          max-width: 100%;
          height: auto;
          object-fit: cover;
          object-position: center top;
          border: 1px solid #b1b4b6;
          background-color: #f3f2f1;
        }
        /* Smooth jump targets */
        :global(#biography),
        :global(#key-details),
        :global(#other-current-roles),
        :global(#positions-held),
        :global(#academic-qualifications),
        :global(#committee-memberships),
        :global(#contact),
        :global(#parliamentary-contributions) {
          scroll-margin-top: 1rem;
        }
        /* Tablet and up (GOV.UK tablet breakpoint ~40.0625em): side column size */
        @media (min-width: 40.0625em) {
          .app-person-portrait {
            max-width: 200px;
          }
          .app-person-portrait__img {
            max-width: 200px;
            max-height: 260px;
          }
        }
      `}</style>
    </>
  );
}
