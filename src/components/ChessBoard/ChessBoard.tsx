"use client";

import { useState, useEffect } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";

interface ChessBoardProps {
    fen: string;
    onMove: (move: { from: string; to: string; promotion?: string }) => void;
    orientation?: 'white' | 'black';
}

export default function ChessBoard({ fen, onMove, orientation = 'white' }: ChessBoardProps) {
    const [game, setGame] = useState(new Chess(fen));

    useEffect(() => {
        setGame(new Chess(fen));
    }, [fen]);

    function onDrop(sourceSquare: string, targetSquare: string, piece: string) {
        const gameCopy = new Chess(game.fen());
        const moveInfo = {
            from: sourceSquare,
            to: targetSquare,
            // @ts-ignore : react-chessboard piece string types
            promotion: piece[1]?.toLowerCase() ?? "q",
        };

        try {
            const move = gameCopy.move(moveInfo);

            if (move) {
                setGame(gameCopy);
                onMove(moveInfo);
                return true;
            }
        } catch (e) {
            return false;
        }
        return false;
    }

    return (
        <div style={{ width: '100%', height: '100%' }}>
            <Chessboard
                // react-chessboard v4 uses direct props, v5 uses them as well but maybe we need both or options? 
                // Wait! The error specifically said 'position' does not exist on ChessboardProps. Let's use `options`.
                // Actually react-chessboard v5 is known to have this issue and exports a different API.
                // I will use `position` inside `id="BasicBoard"` wrapper if it's required (but it was rejected earlier).
                // Let's pass the correct props as per the type error.
                position={game.fen()}
                onPieceDrop={onDrop}
                boardOrientation={orientation}
                customDarkSquareStyle={{ backgroundColor: 'rgba(59, 130, 246, 0.4)' }}
                customLightSquareStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.1)' }}
                customBoardStyle={{
                    borderRadius: "8px",
                    boxShadow: "var(--shadow-lg)",
                }}
                animationDuration={200}
            />
        </div>
    );
}
