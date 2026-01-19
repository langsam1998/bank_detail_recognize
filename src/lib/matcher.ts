import Fuse from 'fuse.js';
import dayjs from 'dayjs';
import { Transaction, MatchResult } from '../types/index';

export class TransactionMatcher {
    
    findMatches(transactionsA: Transaction[], transactionsB: Transaction[]): MatchResult[] {
        const matches: MatchResult[] = [];
        
        // Bucket by amount (abs int)
        const bucketsB = new Map<number, Transaction[]>();
        transactionsB.forEach(tx => {
            const key = Math.floor(Math.abs(tx.amount));
            if (!bucketsB.has(key)) bucketsB.set(key, []);
            bucketsB.get(key)?.push(tx);
        });

        transactionsA.forEach(txA => {
            const key = Math.floor(Math.abs(txA.amount));
            // Check current bucket and neighbors (in case of .99 vs .00 issues, though floor handles 100.99 -> 100)
            // Just checking same bucket for MVP speed
            const candidates = bucketsB.get(key) || [];
            
            let bestMatch: MatchResult | null = null;
            let bestScore = 0;
            const partialMatches: MatchResult[] = [];

            candidates.forEach(txB => {
                const { score, explanation } = this.calculateScore(txA, txB);
                
                const result: MatchResult = {
                    transaction_a: txA,
                    transaction_b: txB,
                    score,
                    explanation
                };

                if (score >= 90 && score > bestScore) {
                    bestScore = score;
                    bestMatch = result;
                } else if (score >= 50) {
                    partialMatches.push(result);
                }
            });

            if (bestMatch) {
                matches.push(bestMatch);
                // Greedy: Remove matched B? For now, allowing multiple matches logic (N-to-N possible in reality?)
                // Usually 1-to-1. But let's keep it simple.
            } else if (partialMatches.length > 0) {
                // Sort by score
                partialMatches.sort((a, b) => b.score - a.score);
                matches.push(partialMatches[0]);
            }
        });

        return matches.sort((a, b) => b.score - a.score);
    }

    private calculateScore(a: Transaction, b: Transaction): { score: number, explanation: any } {
        let score = 0;
        const explanation: any = {};

        // 1. Amount Match (Weight 50)
        const amountDiff = Math.abs(Math.abs(a.amount) - Math.abs(b.amount));
        if (amountDiff < 0.01) {
            score += 50;
            explanation.amount_match = true;
        } else {
            return { score: 0, explanation }; // Fast fail
        }

        // 2. Time Match (Weight 30)
        const timeA = dayjs(a.trade_time);
        const timeB = dayjs(b.trade_time);
        const diffSeconds = Math.abs(timeA.diff(timeB, 'second'));

        explanation.time_diff_seconds = diffSeconds;

        if (diffSeconds <= 60) {
            score += 30;
            explanation.time_match = "Within 1 minute";
        } else if (diffSeconds <= 300) {
            score += 20;
            explanation.time_match = "Within 5 minutes";
        } else if (diffSeconds <= 86400 && timeA.isSame(timeB, 'day')) {
             score += 10;
             explanation.time_match = "Same day";
        } else {
            explanation.time_match = "No match";
        }

        // 3. Direction Match
        if (a.direction !== b.direction) {
            score += 10;
            explanation.direction_match = true;
        } else {
            score -= 20; // Penalty
            explanation.direction_match = false;
        }

        // 4. Text Similarity (Weight 20)
        // Using simple inclusion or basic distance for MVP without heavy libs
        const summaryScore = this.calculateTextSimilarity(a.summary || "", b.summary || "");
        const nameScore = this.calculateTextSimilarity(a.counterparty_name || "", b.counterparty_name || "");

        if (summaryScore > 0.7) {
            score += 10;
            explanation.summary_match = true;
        }
        
        // Note: Name matching is tricky cross-statement (A's counterparty is B, B's counterparty is A)
        // So checking if A.counterparty matches B.counterparty might be wrong?
        // But for "Same Transaction", the description usually contains the other party.
        // Let's keep it simple.
        if (nameScore > 0.7) {
            score += 10;
            explanation.name_match = true;
        }

        return { score, explanation };
    }

    private calculateTextSimilarity(s1: string, s2: string): number {
        if (!s1 || !s2) return 0;
        if (s1 === s2) return 1;
        if (s1.includes(s2) || s2.includes(s1)) return 0.8;
        return 0; // Simple fallback
    }
}
