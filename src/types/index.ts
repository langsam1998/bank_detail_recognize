export interface Transaction {
    id: string;
    source_file: string;
    trade_time: string;
    amount: number;
    currency: string;
    direction: "IN" | "OUT";
    counterparty_account?: string;
    counterparty_name?: string;
    summary?: string;
    raw_data: any;
    source_row_index?: number; // Added
}

export interface MatchResult {
    transaction_a: Transaction;
    transaction_b: Transaction;
    score: number;
    explanation: {
        amount_match?: boolean;
        time_match?: string;
        direction_match?: boolean;
        time_diff_seconds?: number;
        [key: string]: any;
    };
}

export interface MatchResponse {
    job_id: string;
    status: string;
    summary: {
        total_transactions_a: number;
        total_transactions_b: number;
        matched_pairs: number;
        match_rate: number;
    };
    matches: MatchResult[];
    unmatched_a: Transaction[];
    unmatched_b: Transaction[];
}
