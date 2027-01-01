export type CandidateOverview = {
    id: string;

    candidate_name: string;
    candidate_current_job: string | null;

    candidate_metadata: Record<string, any> | null;

    skills: string[] | null;
    total_resumes: number;

    avg_score: number | null;
    best_score: number | null;

    applied_roles: string[];
    resumes?: CandidateRepositoryResume[];
};

export type CandidateRepositoryResume = {
    application_id?: string | null;
    resume_id: string;
    resume_url: string | null;
    screening: {
        id: string;
        title: string;
    };
};



export type CandidateDetails = {
    resume_id: string;
    screening_id: string;
    screening_title: string;
    score_id: string;
    candidate_score: number;
    stage: string;
    stage_history: Array<Record<string, any>>;
    created_at: string;
    updated_at: string;
    screening_avg_score: number;
}


import type { MatchTierId } from "@/types/index";

export type SortField = "best_score" | "avg_score" | "candidate_name" | "stage" | "total_resumes" | `cat:${string}`;

export interface SortRule {
  field: SortField;
  direction: "asc" | "desc";
}

export type CandidateRepositoryQueryParams = {
    page_size: number;
    search: string;
    stage: string[];
    match: MatchTierId[];
    sort: SortRule[];
}
