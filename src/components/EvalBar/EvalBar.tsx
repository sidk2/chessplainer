"use client";

interface EvalBarProps {
    evaluation: number; // Positive means white is better, negative means black is better
    isMate?: boolean;
}

export default function EvalBar({ evaluation, isMate = false }: EvalBarProps) {
    // Clamp evaluation for visual display (typically -10 to +10)
    const maxEval = 10;
    let clamped = Math.max(-maxEval, Math.min(maxEval, evaluation));

    // Convert to percentage (50% is 0 eval, 100% is +10 eval, 0% is -10 eval)
    let percentage = 50 + (clamped / maxEval) * 50;

    if (isMate) {
        percentage = evaluation > 0 ? 100 : 0;
    }

    return (
        <div
            style={{
                width: '30px',
                height: '100%',
                backgroundColor: '#262626', // dark background for black's advantage
                borderRadius: '8px',
                overflow: 'hidden',
                position: 'relative',
                boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.5)',
                border: '1px solid var(--border-subtle)'
            }}
        >
            <div
                style={{
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    width: '100%',
                    height: `${percentage}%`,
                    backgroundColor: '#f8fafc', // white background for white's advantage
                    transition: 'height 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
                }}
            />
            <div
                style={{
                    position: 'absolute',
                    top: '50%',
                    left: 0,
                    width: '100%',
                    height: '2px',
                    backgroundColor: 'rgba(255,0,0,0.5)', // center line
                    transform: 'translateY(-50%)',
                    zIndex: 10
                }}
            />
            <div style={{
                position: 'absolute',
                bottom: percentage > 50 ? '4px' : 'auto',
                top: percentage <= 50 ? '4px' : 'auto',
                left: 0,
                width: '100%',
                textAlign: 'center',
                color: percentage > 50 ? '#000' : '#fff',
                fontSize: '0.7rem',
                fontWeight: 'bold',
                zIndex: 10
            }}>
                {isMate ? `M${Math.abs(evaluation)}` : Math.abs(evaluation).toFixed(1)}
            </div>
        </div>
    );
}
