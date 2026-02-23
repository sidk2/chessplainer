"use client";

import styles from './page.module.css';
import { Crown } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Chess } from 'chess.js';
import ChessBoard from '@/components/ChessBoard/ChessBoard';
import EvalBar from '@/components/EvalBar/EvalBar';
import MoveHistory from '@/components/MoveHistory/MoveHistory';
import DatabaseExplorer from '@/components/DatabaseExplorer/DatabaseExplorer';
import TutorChat from '@/components/TutorChat/TutorChat';
import { useStockfish } from '@/hooks/useStockfish';

export default function Home() {
  const [game, setGame] = useState(new Chess());
  const [viewIndex, setViewIndex] = useState(-1);

  const { evaluation, evaluatePosition, evaluatePositionAsync, isReady } = useStockfish();

  // Derived FEN
  const currentViewFen = (() => {
    if (viewIndex === -1) return game.fen();
    const tempGame = new Chess();
    const history = game.history();
    for (let i = 0; i <= viewIndex; i++) {
      tempGame.move(history[i]);
    }
    return tempGame.fen();
  })();

  // Evaluate whenever the viewed game fen changes
  useEffect(() => {
    if (isReady) {
      evaluatePosition(currentViewFen);
    }
  }, [currentViewFen, isReady, evaluatePosition]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setViewIndex(prev => {
          const historyLength = game.history().length;
          if (historyLength === 0) return -1;
          if (prev === -1) return historyLength - 2; // Go back one from current (which is historyLength - 1)
          return Math.max(0, prev - 1);
        });
      } else if (e.key === 'ArrowRight') {
        setViewIndex(prev => {
          if (prev === -1) return -1; // Already at latest
          const historyLength = game.history().length;
          if (prev >= historyLength - 2) return -1; // Going right from the second-to-last move goes to latest
          return prev + 1;
        });
      } else if (e.key === 'ArrowUp') {
        setViewIndex(0); // Go to start
      } else if (e.key === 'ArrowDown') {
        setViewIndex(-1); // Go to end
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [game]);

  function onUserMove(move: { from: string; to: string; promotion?: string }) {
    const gameCopy = new Chess();
    // If we're exploring history, truncate history and start a new line from here
    if (viewIndex !== -1) {
      const history = game.history();
      for (let i = 0; i <= viewIndex; i++) {
        gameCopy.move(history[i]);
      }
    } else {
      gameCopy.loadPgn(game.pgn());
    }

    try {
      gameCopy.move(move);
      setGame(gameCopy);
      setViewIndex(-1); // Snap to latest move
    } catch {
      // Invalid move handling
    }
  }

  function onAIMove(moveStr: string): string {
    const gameCopy = new Chess();
    if (viewIndex !== -1) {
      const history = game.history();
      for (let i = 0; i <= viewIndex; i++) {
        gameCopy.move(history[i]);
      }
    } else {
      gameCopy.loadPgn(game.pgn());
    }

    try {
      gameCopy.move(moveStr);
      setGame(gameCopy);
      setViewIndex(-1); // Snap to latest move
      return gameCopy.fen();
    } catch {
      throw new Error(`Invalid move: ${moveStr}`);
    }
  }

  return (
    <main className={styles.container}>
      <nav className={styles.navbar}>
        <div className={styles.logo}>
          <Crown className={styles.logoIcon} size={28} />
          <span className="text-gradient">AI Chess Tutor</span>
        </div>
        <div>
          <button className="btn-primary" onClick={() => { setGame(new Chess()); setViewIndex(-1); }}>New Game</button>
        </div>
      </nav>

      <div className={styles.mainContent}>
        <section className={styles.boardArea}>
          <div className={styles.boardContainer}>
            <div style={{ display: 'flex', gap: '1.5rem', height: '100%' }}>
              <div style={{ width: '30px', flexShrink: 0 }}>
                <EvalBar evaluation={evaluation.score} isMate={evaluation.isMate} />
              </div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <ChessBoard fen={currentViewFen} onMove={onUserMove} />
                <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem' }}>
                  <button
                    className="btn-secondary"
                    onClick={() => setViewIndex(0)}
                    disabled={game.history().length === 0 || viewIndex === 0}
                    style={{ padding: '0.25rem 0.75rem', borderRadius: '4px' }}
                  >
                    &laquo;
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => setViewIndex(prev => {
                      const historyLength = game.history().length;
                      if (historyLength === 0) return -1;
                      if (prev === -1) return historyLength - 2;
                      return Math.max(0, prev - 1);
                    })}
                    disabled={game.history().length === 0 || viewIndex === 0}
                    style={{ padding: '0.25rem 0.75rem', borderRadius: '4px' }}
                  >
                    &lsaquo;
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => setViewIndex(prev => {
                      if (prev === -1) return -1;
                      const historyLength = game.history().length;
                      if (prev >= historyLength - 2) return -1;
                      return prev + 1;
                    })}
                    disabled={viewIndex === -1}
                    style={{ padding: '0.25rem 0.75rem', borderRadius: '4px' }}
                  >
                    &rsaquo;
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => setViewIndex(-1)}
                    disabled={viewIndex === -1}
                    style={{ padding: '0.25rem 0.75rem', borderRadius: '4px' }}
                  >
                    &raquo;
                  </button>
                </div>
              </div>
            </div>

            <div style={{ height: '200px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ flex: 1 }}>
                <MoveHistory history={game.history()} />
              </div>
              <div style={{ flex: 1 }}>
                <DatabaseExplorer fen={currentViewFen} />
              </div>
            </div>
          </div>
        </section>

        <section className={styles.sidebar}>
          <TutorChat
            currentFen={currentViewFen}
            evaluation={evaluation.score}
            evaluatePositionAsync={evaluatePositionAsync}
            onAIMove={onAIMove}
          />
        </section>
      </div>
    </main>
  );
}
