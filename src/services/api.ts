import { Transaction, MatchResult } from '../types/index';
import { StatementParser } from '../lib/parser';
import { TransactionMatcher } from '../lib/matcher';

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

export const uploadAndMatch = async (file1: File, file2: File): Promise<MatchResponse> => {
    // Client-side processing
    const parser = new StatementParser();
    const matcher = new TransactionMatcher();

    console.log("Parsing File A...");
    const transactionsA = await parser.parseFile(file1, "A");
    console.log("Parsing File B...");
    const transactionsB = await parser.parseFile(file2, "B");

    console.log("Matching...");
    const matches = matcher.findMatches(transactionsA, transactionsB);

    // Filter matched IDs
    const matchedIdsA = new Set(matches.map(m => m.transaction_a.id));
    const matchedIdsB = new Set(matches.map(m => m.transaction_b.id));

    const unmatchedA = transactionsA.filter(t => !matchedIdsA.has(t.id));
    const unmatchedB = transactionsB.filter(t => !matchedIdsB.has(t.id));

    return {
        job_id: `local-${Date.now()}`,
        status: 'completed',
        summary: {
            total_transactions_a: transactionsA.length,
            total_transactions_b: transactionsB.length,
            matched_pairs: matches.length,
            match_rate: matches.length / Math.min(transactionsA.length, transactionsB.length) || 0
        },
        matches,
        unmatched_a: unmatchedA,
        unmatched_b: unmatchedB
    };
};
