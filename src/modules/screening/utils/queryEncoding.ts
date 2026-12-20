import { ScreeningSearchParams as ScoredResumeSearchFilterSchema, ApplicationsSearchParams } from "@/modules/screening/types/searchSchema";
import { Application } from "../types/application.type";
import { DEFAULT_MIN, DEFAULT_MAX } from "@/modules/screening/types/searchSchema";
import type { RangeFilter, ApplicationSearchRequest } from "@/modules/screening/types/searchSchema";
import { normalizeActivityTimeForApi } from "@/modules/screening/utils/activityTime";

/**
 * The experience range is always present, because the schema gives it a
 * default so the slider has something to render. Sending it regardless turns
 * a slider nobody touched into a filter: the full range is the absence of a
 * filter, so it must not reach the API.
 */
function experienceFilter(range?: RangeFilter): RangeFilter | undefined {
  if (!range) return undefined;
  // Either bound being absent is itself an open end.
  const min = range.min ?? DEFAULT_MIN;
  const max = range.max ?? DEFAULT_MAX;
  const coversEverything = min <= DEFAULT_MIN && max >= DEFAULT_MAX;
  return coversEverything ? undefined : range;
}

const DEFAULT_LIMIT: number = 30;


/**
 * A small utility that translates the Screening tab's URL search state into the query parameters expected by the backend API.
 */
export function buildScreeningQuery(
  // params: ScoredResumeSearchFilterSchema,
  cursor?: string | null,
  limit: number = DEFAULT_LIMIT
): URLSearchParams {

  const qs = new URLSearchParams();

  qs.set("limit", String(Math.min(30, Math.max(1, limit))));

  if (cursor) {
    qs.set("cursor", cursor);
  }

  // qs.set("type", params.screenType);


  // if (params.screenStage && params.screenStage.length > 0) {
  //   qs.set("stage", params.screenStage.join(","));
  // }

  // if (params.screenMatch && params.screenMatch.length > 0) {
  //   qs.set("match", params.screenMatch.join(","));
  // }

  // if (params.screenOverallScore?.min !== undefined) {
  //   qs.set("overall_min", String(params.screenOverallScore.min),);
  // }

  // if (params.screenOverallScore?.max !== undefined) {
  //   qs.set(
  //     "overall_max",
  //     String(params.screenOverallScore.max),
  //   );
  // }

  // if (params.screenCategoryScores) {

  //   for (const [name, range] of Object.entries(
  //     params.screenCategoryScores,
  //   )) {
  //     if (range.min !== undefined) {
  //       qs.set(
  //         `cat_min[${name}]`,
  //         String(range.min),
  //       );
  //     }

  //     if (range.max !== undefined) {
  //       qs.set(
  //         `cat_max[${name}]`,
  //         String(range.max),
  //       );
  //     }
  //   }
  // }

  // if (params.screenSort.length > 0) {
  //   qs.set(
  //     "sort",
  //     params.screenSort
  //       .map(
  //         ({ field, direction }) =>
  //           `${field}:${direction}`,
  //       )
  //       .join(","),
  //   );
  // }




  return qs;
}


export function buildScreeningFiltersBody(
  params: ScoredResumeSearchFilterSchema
) {
  return {
    // Screening filters
    must_have_passed: params.screenMustHavePassed,

    stages:
      params.screenStage?.length
        ? params.screenStage
        : undefined,

    match:
      params.screenMatch?.length
        ? params.screenMatch
        : undefined,

    overall_score:
      params.screenOverallScore
        ? {
            min: params.screenOverallScore.min,
            max: params.screenOverallScore.max,
          }
        : undefined,

    category_scores:
      params.screenCategoryScores &&
      Object.keys(params.screenCategoryScores).length > 0
        ? params.screenCategoryScores
        : undefined,

    sort:
      params.screenSort?.length
        ? params.screenSort
        : undefined,

    // Application filters
    name: params.sName || undefined,

    type: params.screenType,

    activity_time: normalizeActivityTimeForApi(params.screenActivityTime),

    exp: experienceFilter(params.sExp),

    current_role:
      params.sCurrentRole || undefined,

    current_company:
      params.sCurrentCompany || undefined,

    education:
      params.sEducation || undefined,

    work_ex:
      params.sWorkEx || undefined,

    project:
      params.sProject || undefined,

    certification:
      params.sCertification || undefined,

    achivement:
      params.sAchivement || undefined,

    pors:
      params.sPors || undefined,

    skills: params.sSkills || undefined,

    lang: params.sLang || undefined,
  };
}

/** Translate Screening URL state into the strict /results-new contract. */
export function buildAdvancedSearchFiltersBody(
  params: ScoredResumeSearchFilterSchema
) {
  const query = params.screenQuery?.trim();
  return {
    query: query || undefined,
    type: params.screenType,
    stages: params.screenStage?.length ? params.screenStage : undefined,
    match: params.screenMatch?.length ? params.screenMatch : undefined,
    overall_score: params.screenOverallScore
      ? {
          min: params.screenOverallScore.min,
          max: params.screenOverallScore.max,
        }
      : undefined,
    experience: experienceFilter(params.sExp),
  };
}



/**
 * A small utility that translates the Screening tab's URL search state into the query parameters expected by the backend API.
 */
// For simple query parameters like cursor and limit, we can use this function to build the query string for fetching applications.
// export function buildApplicationQuery(
//   cursor?: string | null,
//   limit: number = DEFAULT_LIMIT
// ): URLSearchParams {
//   const qs = new URLSearchParams();

//   qs.set("limit", String(Math.min(30, Math.max(1, limit))));

//   if (cursor) {
//     qs.set("cursor", cursor);
//   }

//   return qs;
// }

export function buildApplicationQuery(
  // params: ApplicationsSearchParams,
  cursor?: string | null,
  limit: number = DEFAULT_LIMIT
): URLSearchParams {
  const qs = new URLSearchParams();

  qs.set("limit", String(Math.min(30, Math.max(1, limit))));

  if (cursor) {
    qs.set("cursor", cursor);
  }

  // qs.set("type", params.appType);

  // if (params.appName) {
  //   qs.set("name", params.appName);
  // }

  // if (params.appSort?.length) {
  //   qs.set("sort", JSON.stringify(params.appSort));
  // }

  // if (params.appExperience) {
  //   qs.set("exp", JSON.stringify(params.appExperience));
  // }

  // if (params.appCurrentRole) {
  //   qs.set("current_role", params.appCurrentRole);
  // }

  // if (params.appCurrentCompany) {
  //   qs.set("current_company", params.appCurrentCompany);
  // }

  // if (params.education) {
  //   qs.set("education", params.education);
  // }

  // if (params.workEx) {
  //   qs.set("work_ex", params.workEx);
  // }

  // if (params.project) {
  //   qs.set("project", params.project);
  // }

  // if (params.certification) {
  //   qs.set("certification", params.certification);
  // }

  // if (params.achivement) {
  //   qs.set("achievement", params.achivement);
  // }

  // if (params.pors) {
  //   qs.set("pors", params.pors);
  // }

  // if (params.skills) {
  //   qs.set("skills", JSON.stringify(params.skills));
  // }

  // if (params.lang) {
  //   qs.set("lang", JSON.stringify(params.lang));
  // }

  return qs;
}


export function buildApplicationFiltersBody(params: ApplicationsSearchParams) {

  return {
    name: params.appName || undefined,
    type: params.appType,

    // /get-applications only accepts parsed activity. Keep this guard at the
    // request boundary as well as in the UI so stale/manually-edited URL state
    // can never send scored, voice, or interview and trigger a 422.
    activity_time:
      params.appActivityTime?.activity_type === "parsed"
        ? normalizeActivityTimeForApi(params.appActivityTime)
        : null,

    sort: params.appSort?.length
      ? params.appSort
      : undefined,

    exp: experienceFilter(params.appExperience),

    current_role: params.appCurrentRole || undefined,
    current_company: params.appCurrentCompany || undefined,
    education: params.education || undefined,
    work_ex: params.workEx || undefined,
    project: params.project || undefined,
    certification: params.certification || undefined,
    achivement: params.achivement || undefined,
    pors: params.pors || undefined,
    skills: params.skills || undefined,
    lang: params.lang || undefined,
  };
}

/** Translate the existing table state into the unified search contract. */
export function buildApplicationSearchBody(
  params: ApplicationsSearchParams | ScoredResumeSearchFilterSchema,
  screeningId?: string,
): ApplicationSearchRequest {
  const boundary = screeningId !== undefined
    ? { boundary: "job" as const, screening_id: screeningId }
    : { boundary: "account" as const };
  const parsed = "appType" in params;
  const legacy = parsed ? buildApplicationFiltersBody(params) : buildScreeningFiltersBody(params);
  const activity = legacy.activity_time;
  const activity_time = activity && (activity.time_min || activity.time_max)
    ? { activity_type: activity.activity_type, time_min: activity.time_min ?? undefined, time_max: activity.time_max ?? undefined }
    : undefined;
  const user_query = (parsed ? params.appQuery : params.screenQuery)?.trim() || undefined;
  type SearchSort = NonNullable<ApplicationSearchRequest['sort']>[number];
  const fields: SearchSort['field'][] = ['overall_score', 'experience', 'name', 'candidate_name', 'stage', 'applied_at'];
  const rawSort: { field: string; direction: 'asc' | 'desc' }[] | undefined = legacy.sort;
  const sort = rawSort?.filter((rule): rule is SearchSort => fields.includes(rule.field as SearchSort['field']));
  const common = {
    ...boundary,
    type: legacy.type,
    user_query,
    user_defined_scope: user_query ? (parsed ? params.appScope : params.screenScope) : undefined,
    name: legacy.name,
    experience: legacy.exp,
    current_role: legacy.current_role,
    current_company: legacy.current_company,
    activity_time,
    sort: sort?.length ? sort : undefined,
  };
  if (parsed) return { ...common, stages: params.appStages?.length ? params.appStages : undefined };
  return {
    ...common,
    stages: params.screenStage?.length ? params.screenStage : undefined,
    match: params.screenMatch?.length ? params.screenMatch : undefined,
    must_have_passed: params.screenMustHavePassed,
    overall_score: params.screenOverallScore,
    category_scores: params.screenCategoryScores && Object.keys(params.screenCategoryScores).length ? params.screenCategoryScores : undefined,
  };
}
