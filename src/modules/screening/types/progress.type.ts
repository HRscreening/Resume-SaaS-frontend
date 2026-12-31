export type ResumeParsingBodyType = {
    id: string;
    url: string;
    filename: string;
    status: string;
}

export type RegisteredIngestion = {
    id: string;
    filename: string;
    status: string;
    batch_id: string | null;
};

export type ParsingIngestion = {
    id: string;
    filename: string;
    phase: string;
    revision?: number | null;
    parse_revision?: number | null;
    application_id?: string | null;
    error_msg?: string | null;
};

export type ParsingBatchSnapshot = {
    type: "Parsing_Batch_Snapshot";
    batch_id: string;
    status: string;
    total_files: number;
    parsed_count: number;
    failed_count: number;
    ingestions: ParsingIngestion[];
};

export type ParsingEvent = ParsingBatchSnapshot | {
    type: "Parsing";
    ingestion_ids: string[];
    phase: string;
    revision: number | null;
    parse_revision: number | null;
    application_id: string | null;
    message: string | null;
} | {
    type: "Parsing_Batch_Complete";
    batch_id: string;
};

export type ResumeScoringBodyType = {
    id: string;
    url: string;
    filename: string;
    status: string;
}

export type ResumeBatchBodyType = {
    id: string;
    url: string;
    filename: string;
    status: string;
}

export type EventBodyType = {
    type: 'Parsing' | 'Scoring' | 'Screening' | 'Parsing_Batch_Complete' | 'Scoring_Batch_Complete';
    resume_id: string;
    data?: any;
    status: string;
    message: string;
}

export type STAGE_CONFIG_TYPE = Record<string, { label: string; color: string; icon: "spin" | "check" | "error" | "wait" }>
