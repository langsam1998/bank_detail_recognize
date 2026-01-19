import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle, AlertTriangle, ArrowRight } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useStore } from '../store';
import { MatchResult, Transaction } from '../types/index';

const TransactionCard: React.FC<{ tx: Transaction; label: string }> = ({ tx, label }) => (
    <div className="bg-white p-4 rounded border border-gray-200 shadow-sm text-sm">
        <div className="font-semibold text-gray-700 mb-2 border-b pb-1 flex justify-between items-center">
            <div className="flex items-center space-x-2">
                <span>{label}</span>
                {tx.source_row_index && (
                    <span className="bg-gray-100 text-gray-500 text-xs px-1.5 py-0.5 rounded border border-gray-300">
                        Line {tx.source_row_index}
                    </span>
                )}
            </div>
            <span className={tx.amount >= 0 ? "text-green-600" : "text-red-600"}>
                {tx.amount.toFixed(2)} {tx.currency}
            </span>
        </div>
        <div className="space-y-1">
            <div className="flex justify-between">
                <span className="text-gray-500">Date:</span>
                <span>{new Date(tx.trade_time).toLocaleString()}</span>
            </div>
            {tx.summary && (
                <div className="flex justify-between">
                    <span className="text-gray-500">Summary:</span>
                    <span className="truncate max-w-[200px]" title={tx.summary}>{tx.summary}</span>
                </div>
            )}
             {tx.counterparty_name && (
                <div className="flex justify-between">
                    <span className="text-gray-500">Counterparty:</span>
                    <span className="truncate max-w-[200px]">{tx.counterparty_name}</span>
                </div>
            )}
        </div>
    </div>
);

const MatchRow: React.FC<{ match: MatchResult }> = ({ match }) => {
    return (
        <div className="bg-gray-50 rounded-lg p-4 mb-4 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                    <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs font-bold rounded">
                        Score: {match.score}
                    </span>
                    <span className="text-xs text-gray-500">
                        Reason: {Object.entries(match.explanation).map(([k, v]) => `${k}: ${v}`).join(', ')}
                    </span>
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative">
                <TransactionCard tx={match.transaction_a} label="Statement A" />
                
                <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-full p-1 border shadow-sm z-10">
                    <ArrowRight className="w-4 h-4 text-gray-400" />
                </div>
                
                <TransactionCard tx={match.transaction_b} label="Statement B" />
            </div>
        </div>
    );
};

export const ResultsPage: React.FC = () => {
    const { results } = useStore();
    const navigate = useNavigate();

    if (!results) {
        return (
            <div className="text-center py-20">
                <p className="text-gray-500 mb-4">未找到结果，请先上传文件。</p>
                <Button onClick={() => navigate('/')}>返回首页</Button>
            </div>
        );
    }

    const highConfidenceMatches = results.matches.filter(m => m.score >= 90);
    const potentialMatches = results.matches.filter(m => m.score < 90);

    return (
        <div className="max-w-6xl mx-auto p-8">
            <div className="flex items-center justify-between mb-8">
                <div className="flex items-center space-x-4">
                    <Button variant="outline" size="sm" onClick={() => navigate('/')}>
                        <ArrowLeft className="w-4 h-4 mr-1" /> 返回
                    </Button>
                    <h1 className="text-2xl font-bold text-gray-900">对账结果</h1>
                </div>
                <div className="text-sm text-gray-500">
                    任务 ID: {results.job_id.substring(0, 8)}
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                <div className="bg-white p-4 rounded-lg shadow border border-gray-200">
                    <div className="text-gray-500 text-sm">流水 A 总数</div>
                    <div className="text-2xl font-bold">{results.summary.total_transactions_a}</div>
                </div>
                <div className="bg-white p-4 rounded-lg shadow border border-gray-200">
                    <div className="text-gray-500 text-sm">流水 B 总数</div>
                    <div className="text-2xl font-bold">{results.summary.total_transactions_b}</div>
                </div>
                <div className="bg-white p-4 rounded-lg shadow border border-gray-200">
                    <div className="text-gray-500 text-sm">匹配对数</div>
                    <div className="text-2xl font-bold text-green-600">{results.summary.matched_pairs}</div>
                </div>
                <div className="bg-white p-4 rounded-lg shadow border border-gray-200">
                    <div className="text-gray-500 text-sm">匹配率</div>
                    <div className="text-2xl font-bold text-blue-600">{(results.summary.match_rate * 100).toFixed(1)}%</div>
                </div>
            </div>

            <div className="space-y-6">
                {/* High Confidence Matches */}
                <h2 className="text-xl font-semibold flex items-center text-green-700">
                    <CheckCircle className="w-5 h-5 mr-2" />
                    确认匹配 ({highConfidenceMatches.length})
                </h2>
                
                {highConfidenceMatches.length > 0 ? (
                    highConfidenceMatches.map((match, idx) => (
                        <MatchRow key={`high-${idx}`} match={match} />
                    ))
                ) : (
                    <div className="text-center py-6 bg-gray-50 rounded border border-dashed border-gray-300 mb-8">
                        <p className="text-gray-500">未找到高置信度匹配。</p>
                    </div>
                )}

                {/* Potential Matches */}
                <h2 className="text-xl font-semibold flex items-center text-yellow-700 mt-12">
                    <AlertTriangle className="w-5 h-5 mr-2" />
                    疑似匹配 / 需人工复核 ({potentialMatches.length})
                </h2>
                <p className="text-sm text-gray-500 mb-4">
                    以下交易匹配分数较低 (50-89)，请人工确认。
                </p>

                {potentialMatches.length > 0 ? (
                    potentialMatches.map((match, idx) => (
                        <MatchRow key={`low-${idx}`} match={match} />
                    ))
                ) : (
                    <div className="text-center py-6 bg-gray-50 rounded border border-dashed border-gray-300">
                        <p className="text-gray-500">未找到疑似匹配。</p>
                    </div>
                )}
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div>
                    <h2 className="text-xl font-semibold flex items-center mb-4 text-gray-700">
                        <AlertTriangle className="w-5 h-5 text-yellow-500 mr-2" />
                        流水 A 未匹配 ({results.unmatched_a.length})
                    </h2>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                        {results.unmatched_a.map((tx, i) => (
                            <TransactionCard key={i} tx={tx} label={`行 ${tx.source_row_index || i+1}`} />
                        ))}
                    </div>
                 </div>
                 <div>
                    <h2 className="text-xl font-semibold flex items-center mb-4 text-gray-700">
                        <AlertTriangle className="w-5 h-5 text-yellow-500 mr-2" />
                        流水 B 未匹配 ({results.unmatched_b.length})
                    </h2>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                        {results.unmatched_b.map((tx, i) => (
                            <TransactionCard key={i} tx={tx} label={`行 ${tx.source_row_index || i+1}`} />
                        ))}
                    </div>
                 </div>
            </div>
        </div>
    );
};
