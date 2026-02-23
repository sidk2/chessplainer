import { useEffect, useRef, useState, useCallback } from 'react';

export interface StockfishEvaluation {
    score: number; // Centipawns, or mate in N
    isMate: boolean;
    bestMove: string;
}

export function useStockfish() {
    const workerRef = useRef<Worker | null>(null);
    const currentTurnRef = useRef<'w' | 'b'>('w');
    const [evaluation, setEvaluation] = useState<StockfishEvaluation>({ score: 0, isMate: false, bestMove: '' });
    const [isReady, setIsReady] = useState(false);

    // Track active async evaluation requests
    const asyncEvalResolveRef = useRef<((evalResult: StockfishEvaluation) => void) | null>(null);
    const asyncEvalCurrentScoreRef = useRef<{ score: number, isMate: boolean }>({ score: 0, isMate: false });

    useEffect(() => {
        // Initialize Web Worker
        workerRef.current = new Worker('/stockfish.js');

        workerRef.current.onmessage = (event) => {
            const line = event.data;

            if (line === 'uciok') {
                setIsReady(true);
            } else if (typeof line === 'string' && line.startsWith('info depth')) {
                const match = line.match(/score (cp|mate) (-?\\d+).*bestmove ([a-h1-8qrbn]+)?/) || line.match(/score (cp|mate) (-?\\d+).*/);
                if (match) {
                    const type = match[1];
                    const val = parseInt(match[2], 10);

                    let updatedScore = type === 'cp' ? val / 100 : val;
                    if (currentTurnRef.current === 'b') {
                        updatedScore = -updatedScore; // Stockfish outputs score relative to side to move
                    }
                    const isMate = type === 'mate';

                    setEvaluation(prev => ({
                        ...prev,
                        score: updatedScore,
                        isMate
                    }));

                    // Store latest score for async resolution
                    if (asyncEvalResolveRef.current) {
                        asyncEvalCurrentScoreRef.current = { score: updatedScore, isMate };
                    }
                }
            } else if (typeof line === 'string' && line.startsWith('bestmove')) {
                const match = line.match(/bestmove ([a-h1-8qrbn]+)/);
                if (match) {
                    const bestMove = match[1];
                    setEvaluation(prev => ({ ...prev, bestMove }));

                    // Resolve pending async promise if any
                    if (asyncEvalResolveRef.current) {
                        asyncEvalResolveRef.current({
                            score: asyncEvalCurrentScoreRef.current.score,
                            isMate: asyncEvalCurrentScoreRef.current.isMate,
                            bestMove
                        });
                        asyncEvalResolveRef.current = null;
                    }
                }
            }
        };

        workerRef.current.postMessage('uci');
        workerRef.current.postMessage('isready');

        return () => {
            workerRef.current?.terminate();
        };
    }, []);

    const evaluatePosition = useCallback((fen: string, depth = 15) => {
        if (!workerRef.current || !isReady) return;

        // Extract turn from FEN
        const parts = fen.split(' ');
        if (parts.length > 1) {
            currentTurnRef.current = parts[1] as 'w' | 'b';
        }

        workerRef.current.postMessage('stop');
        workerRef.current.postMessage(`position fen ${fen}`);
        workerRef.current.postMessage(`go depth ${depth}`);
    }, [isReady]);

    const evaluatePositionAsync = useCallback((fen: string, depth = 15): Promise<StockfishEvaluation> => {
        return new Promise((resolve, reject) => {
            if (!workerRef.current || !isReady) {
                reject(new Error("Stockfish not ready"));
                return;
            }

            // Extract turn from FEN
            const parts = fen.split(' ');
            if (parts.length > 1) {
                currentTurnRef.current = parts[1] as 'w' | 'b';
            }

            // Reset current score
            asyncEvalCurrentScoreRef.current = { score: 0, isMate: false };

            // Set up resolution callback
            asyncEvalResolveRef.current = resolve;

            workerRef.current.postMessage('stop');
            workerRef.current.postMessage(`position fen ${fen}`);
            workerRef.current.postMessage(`go depth ${depth}`);
        });
    }, [isReady]);

    return { evaluation, evaluatePosition, evaluatePositionAsync, isReady };
}
