import type { ReactNode } from "react";
import Link from "next/link";
import { createPublicClient } from "@/lib/supabase/public";
import { displayNameWithTitles, type LeaderNameParts } from "@/lib/leaders/display";
import {
  committeeMembershipStatus,
  representationLabel,
  type ParliamentaryChamber,
} from "@/lib/legislature/committees";
import { isInstitutionHistorical } from "@/lib/institutions/fields";
import {
  groupInstitutionPeople,
  orderInstitutionPeopleLevels,
  safePortrait,
  type InstitutionPeopleLevel,
  type InstitutionService,
} from "@/lib/institutions/people-model";
import styles from "./institution-people.module.css";

type Person = LeaderNameParts & {
  id: string;
  slug: string;
  image_url: string | null;
};

type Role = {
  id: string;
  title: string;
  term_start_date: string | null;
  term_end_date: string | null;
  status: string | null;
  rank_order: number | null;
  display_priority: number | null;
  seat_type: string | null;
  nomination_category: string | null;
  county: string | null;
  constituency: string | null;
  person: Person | null;
};

type Legacy = {
  id: string;
  name: string;
  title: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean | null;
  profile_url: string | null;
  image_url: string | null;
};

function yearLabel(date: string | null) {
  if (!date) return null;
  const match = /^\d{4}/.exec(date);
  return match ? match[0] : null;
}

function serviceDateRange(start: string | null, end: string | null, current: boolean) {
  const startYear = yearLabel(start);
  const endYear = yearLabel(end);

  if (!startYear && !endYear) return "Dates not recorded";
  if (!startYear) return `Until ${endYear}`;
  if (!endYear) return current ? `${startYear} to present` : `From ${startYear}`;
  if (startYear === endYear) return startYear;
  return `${startYear} to ${endYear}`;
}

function PeopleCards({
  people,
  current = false,
  hideDates = false,
  headingLevel = 3,
}: {
  people: InstitutionService[][];
  current?: boolean;
  hideDates?: boolean;
  headingLevel?: 3 | 4 | 5 | 6;
}) {
  const PersonHeading = `h${headingLevel}` as const;

  return (
    <ul className={styles.people}>
      {people.map((roles) => {
        const person = roles[0];
        return (
          <li className={styles.person} key={person.personId}>
            {person.image ? (
              // Stored portraits can be on different approved publishers; no image proxy needed.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={person.image}
                alt={`Portrait of ${person.name}`}
                width={160}
                height={160}
                loading="lazy"
                className={styles.portrait}
              />
            ) : (
              <span className={styles.placeholder} aria-hidden="true">
                {person.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join("")}
              </span>
            )}
            <div className={styles.details}>
              <PersonHeading className="govuk-heading-s govuk-!-margin-bottom-2">
                {person.href ? (
                  <Link className="govuk-link" href={person.href}>
                    {person.name}
                  </Link>
                ) : (
                  person.name
                )}
              </PersonHeading>
              <ul className="govuk-list govuk-body-s govuk-!-margin-bottom-0">
                {roles.map((role) => (
                  <li key={role.id}>
                    <strong>{role.title || "Role not recorded"}</strong>
                    {role.detail && (
                      <>
                        <br />
                        <span>{role.detail}</span>
                      </>
                    )}
                    {!hideDates && (
                      <>
                        <br />
                        {serviceDateRange(role.start, role.end, current)}
                      </>
                    )}
                    {role.status &&
                      !["Active", "Former"].includes(role.status) && (
                        <span> · {role.status}</span>
                      )}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default async function InstitutionPeople({
  institutionId,
  status,
  entityLabel = "institution",
  committeeChamber = null,
  afterCurrent = null,
}: {
  institutionId: string;
  status: string | null;
  entityLabel?: string;
  committeeChamber?: ParliamentaryChamber | null;
  afterCurrent?: ReactNode;
}) {
  const db = createPublicClient();
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Africa/Nairobi",
  });
  let services: InstitutionService[];
  let levels: InstitutionPeopleLevel[] = [];
  const assignmentByPerson = new Map<
    string,
    { leader_id: string; level_id: string | null; sort_order: number | null }
  >();
  const assignedCommitteeMemberIds = new Set<string>();

  try {
    const roles: Role[] = [];
    const [levelsResult, assignmentsResult] = await Promise.all([
      db
        .from("institution_people_levels")
        .select("id,name,sort_order,parent_level_id")
        .eq("institution_id", institutionId)
        .order("sort_order"),
      db
        .from("institution_people_assignments")
        .select("leader_id,level_id,sort_order")
        .eq("institution_id", institutionId),
    ]);

    const isMissingPeopleOrdering = (message: string) =>
      /does not exist|schema cache|could not find|PGRST204/i.test(message);

    if (
      levelsResult.error &&
      !isMissingPeopleOrdering(levelsResult.error.message)
    ) {
      throw levelsResult.error;
    }
    if (
      assignmentsResult.error &&
      !isMissingPeopleOrdering(assignmentsResult.error.message)
    ) {
      throw assignmentsResult.error;
    }

    if (!levelsResult.error) {
      levels = (levelsResult.data || []) as InstitutionPeopleLevel[];
    }
    for (const assignment of assignmentsResult.data || []) {
      assignmentByPerson.set(assignment.leader_id, assignment);
    }

    for (let offset = 0; ; offset += 1000) {
      const result = await db
        .from("leader_roles")
        .select(
          `id,title,term_start_date,term_end_date,status,rank_order,display_priority,seat_type,nomination_category,county,constituency,
        person:leaders!leader_roles_leader_id_fkey!inner(id,slug,full_name,first_name,other_names,surname,name_titles,national_honours,image_url)`
        )
        .eq("institution_id", institutionId)
        .eq("person.is_active", true)
        .order("id")
        .range(offset, offset + 999);
      if (result.error) throw result.error;
      const page = (result.data || []) as unknown as Role[];
      roles.push(...page);
      if (page.length < 1000) break;
    }

    const legacyResult = await db
      .from("institution_leaders")
      .select(
        "id,name,title,start_date,end_date,is_current,profile_url,image_url"
      )
      .eq("institution_id", institutionId)
      .order("start_date", { ascending: false });
    if (legacyResult.error) throw legacyResult.error;

    const peopleByName = new Map<string, Person | null>();
    for (const role of roles) {
      if (!role.person?.full_name) continue;
      const name = role.person.full_name.trim().toLowerCase();
      const previous = peopleByName.get(name);
      peopleByName.set(
        name,
        previous === undefined || previous?.id === role.person.id
          ? role.person
          : null
      );
    }

    const levelOrderById = new Map(
      orderInstitutionPeopleLevels(levels).map((level, index) => [
        level.id,
        index + 1,
      ])
    );

    services = roles
      .filter((role) => role.person)
      .map((role) => ({
        id: role.id,
        personId: role.person!.id,
        name: displayNameWithTitles(role.person!),
        href: role.person!.slug
          ? `/government/people/${role.person!.slug}`
          : null,
        image: safePortrait(role.person!.image_url),
        title: role.title,
        detail: committeeChamber ? representationLabel(role) : null,
        start: role.term_start_date,
        end: role.term_end_date,
        status: role.status,
        priority: role.display_priority ?? role.rank_order,
        levelId: assignmentByPerson.get(role.person!.id)?.level_id || null,
        levelOrder:
          levelOrderById.get(
            assignmentByPerson.get(role.person!.id)?.level_id || ""
          ) ?? null,
        personOrder: assignmentByPerson.get(role.person!.id)?.sort_order ?? null,
      }));

    if (committeeChamber) {
      const committeesResult = await db
        .from("parliamentary_committees")
        .select("id")
        .eq("chamber", committeeChamber)
        .eq("is_active", true)
        .eq("is_published", true);
      if (committeesResult.error) throw committeesResult.error;
      const committeeIds = (committeesResult.data || [])
        .map((row) => row.id)
        .filter(Boolean);
      if (committeeIds.length > 0) {
        for (let offset = 0; ; offset += 1000) {
          const membershipResult = await db
            .from("parliamentary_committee_memberships")
            .select("leader_id,start_date,end_date")
            .in("committee_id", committeeIds)
            .order("id")
            .range(offset, offset + 999);
          if (membershipResult.error) throw membershipResult.error;
          const page = membershipResult.data || [];
          for (const row of page) {
            if (
              committeeMembershipStatus(row.start_date, row.end_date, today) ===
              "current"
            ) {
              assignedCommitteeMemberIds.add(row.leader_id);
            }
          }
          if (page.length < 1000) break;
        }
      }
    }

    for (const legacy of (legacyResult.data || []) as Legacy[]) {
      const person = peopleByName.get(legacy.name.trim().toLowerCase());
      if (
        person &&
        services.some(
          (service) =>
            service.personId === person.id &&
            service.title.toLowerCase() === legacy.title.toLowerCase() &&
            service.start === legacy.start_date &&
            service.end === legacy.end_date
        )
      ) {
        continue;
      }
      services.push({
        id: legacy.id,
        personId: person?.id || `legacy-${legacy.name.trim().toLowerCase()}`,
        name: person ? displayNameWithTitles(person) : legacy.name,
        href: person?.slug
          ? `/government/people/${person.slug}`
          : /^\/government\/people\/[a-z0-9-]+$/.test(legacy.profile_url || "")
            ? legacy.profile_url
            : null,
        image: safePortrait(legacy.image_url),
        title: legacy.title,
        start: legacy.start_date,
        end: legacy.end_date,
        status:
          legacy.is_current === true
            ? "Active"
            : legacy.is_current === false
              ? "Former"
              : null,
        priority: null,
      });
    }
  } catch {
    return (
      <section className="govuk-inset-text">
        <h2 className="govuk-heading-m">
          People and service history for this {entityLabel}
        </h2>
        <p className="govuk-body">
          These records could not be loaded. Refresh this page to try again.
        </p>
      </section>
    );
  }

  const historical = isInstitutionHistorical(status);
  const groups = groupInstitutionPeople(services, historical, today, levels);
  const currentByLevel = assignedCommitteeMemberIds.size
    ? groups.currentByLevel
        .map((level) =>
          level.id === "unassigned"
            ? {
                ...level,
                people: level.people.filter(
                  (roles) =>
                    !assignedCommitteeMemberIds.has(roles[0]?.personId || "")
                ),
              }
            : level
        )
        .filter(
          (level) =>
            level.id !== "unassigned" ||
            level.people.length > 0 ||
            level.subcategories.length > 0
        )
    : groups.currentByLevel;

  const leadershipLevels = currentByLevel.filter(
    (level) => level.id !== "unassigned"
  );
  const otherLevels = currentByLevel.filter(
    (level) => level.id === "unassigned"
  );

  const renderLevel = (level: (typeof currentByLevel)[number]) => (
    <section key={level.id} aria-label={level.name} className={styles.level}>
      <h4 className="govuk-heading-m">{level.name}</h4>
      {level.people.length > 0 && (
        <PeopleCards
          people={level.people}
          current
          hideDates={Boolean(committeeChamber)}
          headingLevel={5}
        />
      )}
      {level.subcategories.map((subcategory) => (
        <section key={subcategory.id} className={styles.subcategory}>
          <h5 className="govuk-heading-s">{subcategory.name}</h5>
          <PeopleCards
            people={subcategory.people}
            current
            hideDates={Boolean(committeeChamber)}
            headingLevel={6}
          />
        </section>
      ))}
    </section>
  );

  const hasPeopleRecords = groups.current.length > 0 || groups.former.length > 0 || groups.other.length > 0;
  if (!hasPeopleRecords && !afterCurrent) return null;

  return (
    <section
      aria-labelledby="institution-people-heading"
      className="govuk-!-margin-top-8 govuk-!-margin-bottom-8"
    >
      <h2 id="institution-people-heading" className="govuk-heading-l">
        People who serve this {entityLabel}
      </h2>
      <p className="govuk-body-s">
        Roles and dates recorded against this {entityLabel}. Open a profile to
        see the person’s wider service history.
      </p>

      {!historical && (
        <>
          <h3 className="govuk-heading-m">
            Current people{" "}
            <span className="govuk-caption-m">
              {groups.current.length} recorded
            </span>
          </h3>
          {groups.current.length ? (
            currentByLevel.length ? (
              leadershipLevels.map(renderLevel)
            ) : (
              <PeopleCards
                people={groups.current}
                current
                hideDates={Boolean(committeeChamber)}
                headingLevel={4}
              />
            )
          ) : (
            <p className="govuk-body">
              No current office holders are recorded here yet.
            </p>
          )}
        </>
      )}

      {afterCurrent}
      {!historical && otherLevels.map(renderLevel)}

      {groups.former.length > 0 && (
        <details className="govuk-details" open={historical}>
          <summary className="govuk-details__summary">
            <span className="govuk-details__summary-text">
              Former people and service history ({groups.former.length})
            </span>
          </summary>
          <div className="govuk-details__text">
            <PeopleCards people={groups.former} />
          </div>
        </details>
      )}

      {groups.other.length > 0 && (
        <details className="govuk-details">
          <summary className="govuk-details__summary">
            <span className="govuk-details__summary-text">
              Upcoming, suspended or unconfirmed roles ({groups.other.length})
            </span>
          </summary>
          <div className="govuk-details__text">
            <PeopleCards people={groups.other} />
          </div>
        </details>
      )}

      {historical && !services.length && (
        <p className="govuk-body">
          No service history has been recorded for this institution yet.
        </p>
      )}
    </section>
  );
}
