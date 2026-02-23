"use client";

interface MoveHistoryProps {
    history: string[];
}

export default function MoveHistory({ history }: MoveHistoryProps) {
    // Group into pairs (white, black)
    const pairs: string[][] = [];
    for (let i = 0; i < history.length; i += 2) {
        pairs.push([history[i], history[i + 1] || ""]);
    }

    return (
        <div className="glass-panel" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '0.75rem', borderBottom: '1px solid var(--border-subtle)', fontWeight: 600 }}>
                Move History
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem' }}>
                {pairs.map((pair, index) => (
                    <div
                        key={index}
                        style={{
                            display: 'flex',
                            padding: '0.25rem 0.5rem',
                            backgroundColor: index % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'transparent',
                            borderRadius: '4px'
                        }}
                    >
                        <div style={{ width: '2rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{index + 1}.</div>
                        <div style={{ flex: 1, fontWeight: 500 }}>{pair[0]}</div>
                        <div style={{ flex: 1, fontWeight: 500 }}>{pair[1]}</div>
                    </div>
                ))}
            </div>
        </div>
    );
}
