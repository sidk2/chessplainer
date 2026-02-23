"use client";

import { useState, useEffect } from 'react';

interface MoveStats {
    uci: string;
    san: string;
    white: number;
    draws: number;
    black: number;
    averageRating?: number;
}

interface LichessResponse {
    white: number;
    draws: number;
    black: number;
    moves: MoveStats[];
    topGames: unknown[];
}

interface DatabaseExplorerProps {
    fen: string;
}

export default function DatabaseExplorer({ fen }: DatabaseExplorerProps) {
    const [data, setData] = useState<LichessResponse | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function fetchExplorerData() {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}&moves=5`);
                if (!response.ok) {
                    throw new Error('Failed to fetch from Lichess API');
                }
                const result: LichessResponse = await response.json();
                setData(result);
            } catch (err: unknown) {
                if (err instanceof Error) {
                    setError(err.message);
                } else {
                    setError('An unknown error occurred');
                }
            } finally {
                setIsLoading(false);
            }
        }

        // Debounce the fetch slightly to avoid spamming the API while scrolling history
        const timeoutId = setTimeout(() => {
            fetchExplorerData();
        }, 300);

        return () => clearTimeout(timeoutId);
    }, [fen]);

    if (isLoading && !data) {
        return (
            <div className="glass-panel" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <p style={{ color: 'var(--text-secondary)' }}>Loading database...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="glass-panel" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
                <p style={{ color: 'var(--danger-primary)', fontSize: '0.875rem' }}>Error: {error}</p>
            </div>
        );
    }

    if (!data || data.moves.length === 0) {
        return (
            <div className="glass-panel" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', textAlign: 'center' }}>No master games found for this position.</p>
            </div>
        );
    }

    return (
        <div className="glass-panel" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '0.75rem', borderBottom: '1px solid var(--border-subtle)', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Masters Database</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 400 }}>
                    {data.white + data.draws + data.black} games
                </span>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.5rem', marginBottom: '0.5rem', padding: '0 0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    <div>Move</div>
                    <div>Score (W / D / B)</div>
                </div>
                {data.moves.map((move) => {
                    const total = move.white + move.draws + move.black;
                    const wPct = (move.white / total) * 100;
                    const dPct = (move.draws / total) * 100;
                    const bPct = (move.black / total) * 100;

                    return (
                        <div
                            key={move.uci}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 2fr',
                                gap: '0.5rem',
                                padding: '0.25rem 0.5rem',
                                borderBottom: '1px solid rgba(255,255,255,0.05)',
                                alignItems: 'center',
                                fontSize: '0.875rem'
                            }}
                        >
                            <div style={{ fontWeight: 500 }}>{move.san}</div>

                            {/* Simple bar chart for score */}
                            <div style={{ display: 'flex', height: '12px', borderRadius: '2px', overflow: 'hidden', backgroundColor: '#333' }}>
                                <div style={{ width: `${wPct}%`, backgroundColor: '#fff' }} title={`White: ${Math.round(wPct)}%`} />
                                <div style={{ width: `${dPct}%`, backgroundColor: '#888' }} title={`Draw: ${Math.round(dPct)}%`} />
                                <div style={{ width: `${bPct}%`, backgroundColor: '#444' }} title={`Black: ${Math.round(bPct)}%`} />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
