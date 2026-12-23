/**
 * You can use this file to define the search params schema for the screening module.
 * 
 * This schema will be used to validate the search params in the URL and to generate the search form.
 * 
 * Validation is done using the zod library, which is a TypeScript-first schema declaration and validation library.
 * 
 * Validating the search params in the URL is important to ensure that the params are valid and to prevent errors in the application.
 * 
 * You can as much validation as you want, but keep in mind that the more validation you add, the more complex the search params will be.
 * 
 * This is to ensure that backend and frontend are in sync and that the search params are valid.
 * 
 */

import { z } from "zod";


export const sectionTabs = ["Applications", "Screening"] as const;


export const searchSchema = z.object({
  tab: z.enum(sectionTabs).default("Applications"),
  saved: z.union([z.literal(1), z.literal("1")]).optional(),
  rescoreAction: z.string().uuid().optional(),
});


export type SearchSchema = z.infer<typeof searchSchema>;


//--------------------- Screenings Page Search Params ----------------------

const ScreeningSections = ["Active", "Archived"] as const;

export const screeningsSearchSchema = z.object({
  search: z.string().optional(),
  type: z.enum(ScreeningSections).default("Active"),
})


export type ScreeningsSearchParams = z.infer<typeof screeningsSearchSchema>;








// -------------------------------- Single Screening Page Search Params --------------------------------


export const DEFAULT_MIN = 0;
// Upper bound of the experience slider, and therefore the widest range it can
// express. At 20 this silently hid every candidate with a longer career, which
// on senior roles is most of them.
export const DEFAULT_MAX = 50;
export const DEFAULT_RANGE: RangeFilter = { min: DEFAULT_MIN, max: DEFAULT_MAX };

export const rangeFilterSchema = z.object({
  min: z.number().optional(),
  max: z.number().optional(),
});

export type RangeFilter = z.infer<typeof rangeFilterSchema>;

export const ACTIVITY_TYPES = ["parsed", "scored", "voice", "interview"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
export type SearchScope = ActivityType;

export interface ApplicationSearchRequest {
  boundary: 'job' | 'account';
  screening_id?: string;
  user_query?: string;
  user_defined_scope?: SearchScope;
  application?: { type?: 'ALL' | 'Active' | 'Archived' | 'Deleted'; stage?: string[] };
  resume?: { name?: string; exp?: RangeFilter; role?: string; company?: string };
  score?: { must_have?: boolean; overall_score?: RangeFilter; category_score?: Record<string, RangeFilter>; criterion_filter?: CriterionFilter[] };
  voice?: { overall_score?: RangeFilter; recommendation?: RecommendationFilter; qualification_filter?: unknown[] };
  interview?: { overall_score?: RangeFilter; recommendation?: RecommendationFilter };
  activity_time?: { activity_type: SearchScope; time_min?: string; time_max?: string };
  sort?: { field: 'overall_score' | 'experience' | 'name' | 'candidate_name' | 'stage' | 'applied_at'; direction: 'asc' | 'desc' }[];
}

export const activityTimeFilterSchema = z.object({
  activity_type: z.enum(ACTIVITY_TYPES),
  time_min: z.string().nullable().optional(),
  time_max: z.string().nullable().optional(),
});

export type ActivityTimeFilter = z.infer<typeof activityTimeFilterSchema>;

const sortRuleSchema = <T extends readonly [string, ...string[]]>(
  fields: T
) =>
  z.object({
    field: z.enum(fields),
    direction: z.enum(["asc", "desc"]),
  });

export type SortRule<T extends readonly [string, ...string[]]> = z.infer<ReturnType<typeof sortRuleSchema<T>>>;

// ---------------- Common ----------------

export const ResumeSections = ["Active", "Archived", "Deleted"] as const;


// UI Search Params only used for navigation and UI state, not sent to backend
// So store such params in a separate schema to avoid sending them to backend by mistake
export const uiSearchSchema = z.object({
  tab: z.enum(sectionTabs).default("Applications"),
  saved: z.union([z.literal(1), z.literal("1")]).optional(),
  rescoreAction: z.string().uuid().optional(),
  appId: z.string().optional(), // for opening the analysis sheet for a specific candidate
  infoTab: z.enum(["resume","profile","activity","note"]).optional(),
  screenId: z.string().optional(), // for opening the analysis sheet for a specific candidate
  analysisTab: z.enum(["resume","profile","scorecard","voice","round","activity","note"]).optional(), // for opening the analysis sheet for a specific candidate
  activityOpen: z.union([z.literal(1), z.literal("1")]).optional(),
});

export type UISearchParams = z.infer<typeof uiSearchSchema>;


// ---------------- Applications Search Params ----------------



export const APPLICATION_FILTER_KEYS = [
    "appName",
    "appCurrentRole",
    "appCurrentCompany",
] as const;

export type ApplicationFilterKey = (typeof APPLICATION_FILTER_KEYS)[number];



const ApplicationsSortableFields = ["experience", "name", "stage", "applied_at"] as const;

export type ApplicationsSortableFields = (typeof ApplicationsSortableFields)[number];

// Application Filters (only update if backend filters are updated)
export const applicationSearchSchema = z.object({
  appQuery: z.string().max(500).optional(),
  appScope: z.literal('parsed').optional(),
  appStages: z.array(z.string()).optional(),
  appType: z.enum(ResumeSections).default("Active"),
  appActivityTime: activityTimeFilterSchema.nullable().optional(),
  
  
  appSort: z.array(sortRuleSchema(ApplicationsSortableFields)).optional(),
  appExperience: rangeFilterSchema.default({ min: DEFAULT_MIN, max: DEFAULT_MAX }),
  
  // I think we move these to a common schema so that we can use them in both applications and screening search params
  // Currently we are providing this feature only in application tab
  appName: z.string().optional(),
  appCurrentRole: z.string().optional(),
  appCurrentCompany: z.string().optional(),
  education: z.string().optional(),
  workEx : z.string().optional(),
  project: z.string().optional(),
  certification: z.string().optional(),
  achivement: z.string().optional(),
  pors : z.string().optional(),
  skills : z.string().optional(),
  lang : z.string().optional(),

});


export type ApplicationsSearchParams = z.infer<typeof applicationSearchSchema>;




// ---------------- Screening Search Params ----------------

export type MatchTierId = "strong" | "potential" | "risky" | "poor";

const ScreeningSortableFields = ["overall_score","experience", "candidate_name", "stage", "applied_at", "name"] as const;

const ScreeningSortRuleSchema = z.object({
  field: z.union([z.enum(ScreeningSortableFields), z.string().regex(/^cat:.+$/),]),
  direction: z.enum(["asc", "desc"]),
});

export type ScreeningSortRule = z.infer<typeof ScreeningSortRuleSchema>;


export const CRITERION_CATEGORIES = [
  "Technical Skills & Expertise",
  "Experience & Impact",
  "Qualifications & Role Fit",
] as const;

const scoreOperatorSchema = z.enum(["=", "<>", ">", "<", ">=", "<="]);

export const overallScoreFilterSchema = z.object({
  operator: scoreOperatorSchema,
  value: z.number().min(0).max(100),
});

export type OverallScoreFilter = z.infer<typeof overallScoreFilterSchema>;
export const recommendationFilterSchema = z.enum(["advance", "hold", "reject"]);
export type RecommendationFilter = z.infer<typeof recommendationFilterSchema>;

export const criterionFilterSchema = z.object({
  category: z.enum(CRITERION_CATEGORIES),
  criterion: z.string().min(1),
  operator: scoreOperatorSchema,
  value: z.number().int().min(0).max(10),
});

export type CriterionFilter = z.infer<typeof criterionFilterSchema>;

// Screening Filters (only update if backend filters are updated)
export const screeningSearchSchema = z.object({
  screenQuery: z.string().max(500).optional(),
  screenScope: z.enum(ACTIVITY_TYPES).optional(),
  
  screenStage: z.array(z.string()).optional(),
  screenType: z.enum(ResumeSections).default("Active"),
  screenActivityTime: activityTimeFilterSchema.nullable().optional(),
  screenMustHavePassed: z.boolean().nullable().optional(),
  screenOverallScore: overallScoreFilterSchema.optional().catch(undefined),
  screenVoiceOverallScore: rangeFilterSchema.optional(),
  screenVoiceRecommendation: recommendationFilterSchema.optional(),
  screenInterviewOverallScore: rangeFilterSchema.optional(),
  screenInterviewRecommendation: recommendationFilterSchema.optional(),
  screenCategoryScores: z.record(z.string(), rangeFilterSchema).optional(),
  screenVoiceQualificationFilters: z.array(z.unknown()).optional(),
  screenCriterionFilters: z.array(criterionFilterSchema).optional(),
  screenSort: z.array(ScreeningSortRuleSchema).default([]),


  // Along with this , same filters as applicationSearchSchema are also sent to backend for screening search, so we can't merge as they need to be separate for both tabs

  
  // I think we move these to a common schema so that we can use them in both applications and screening search params
  // Currently we are providing this feature only in application tab
  //using s prefix to avoid confusion with application search params
  sExp: rangeFilterSchema.default({ min: DEFAULT_MIN, max: DEFAULT_MAX }),
  sName: z.string().optional(),
  sCurrentRole: z.string().optional(),
  sCurrentCompany: z.string().optional(),
  sEducation: z.string().optional(),
  sWorkEx : z.string().optional(),
  sProject: z.string().optional(),
  sCertification: z.string().optional(),
  sAchivement: z.string().optional(),
  sPors : z.string().optional(),
  sSkills : z.string().optional(),
  sLang : z.string().optional(),
});


export type ScreeningSearchParams = z.infer<typeof screeningSearchSchema> ;



export const Screening_FILTER_KEYS = [
    "sName",
    "sCurrentRole",
    "sCurrentCompany",
    "sSkills",
    "sEducation",
    "sWorkEx",
    "sProject",
    "sCertification",
    "sAchivement",
    "sPors",
    "sLang",
] as const;

export type ScreeningFilterKey = (typeof Screening_FILTER_KEYS)[number];




// ---------------------- Merged Search Params for individual screening page ----------------------
// .merge depricated
export const screeningDetailsSearchSchema = uiSearchSchema.merge(applicationSearchSchema).merge(screeningSearchSchema);
export type ScreeningDetailsSearchParams = z.infer<typeof screeningDetailsSearchSchema>;
