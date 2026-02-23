"use client";

import { useState, useRef, useEffect } from 'react';

interface Message {
    role: 'user' | 'ai' | 'tool_call' | 'tool_result';
    content: string;
    functionCall?: Record<string, unknown>;
    toolName?: string;
    result?: string;
}

import { StockfishEvaluation } from '@/hooks/useStockfish';

interface TutorChatProps {
    currentFen: string;
    evaluation: number;
    evaluatePositionAsync: (fen: string, depth?: number) => Promise<StockfishEvaluation>;
    onAIMove: (moveStr: string) => string;
}

export default function TutorChat({ currentFen, evaluation, evaluatePositionAsync, onAIMove }: TutorChatProps) {
    const [messages, setMessages] = useState<Message[]>([
        { role: 'ai', content: "Welcome! Make a move whenever you're ready, and feel free to ask me for advice!" }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const processChatResponse = async (currentMessages: Message[]) => {
        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    messages: currentMessages,
                    fen: currentFen,
                }),
            });

            if (!response.ok) {
                throw new Error('Failed to fetch AI response');
            }

            const data = await response.json();

            if (data.isToolCall) {
                const { name, args } = data.functionCall;

                // Add tool call to messages
                const actionText = name === 'analyze_position'
                    ? `Evaluating position at depth ${args.depth || 15}...`
                    : name === 'play_move'
                        ? `Playing move ${args.move} on board...`
                        : `Fetching master games from Lichess...`;

                const messagesWithToolCall: Message[] = [
                    ...currentMessages,
                    { role: 'tool_call', content: actionText, functionCall: data.functionCall }
                ];
                setMessages(messagesWithToolCall);

                if (name === 'analyze_position') {
                    try {
                        // Start evaluation 
                        const result = await evaluatePositionAsync(args.fen, args.depth || 15);

                        const toolResultMessage: Message = {
                            role: 'tool_result',
                            content: `Evaluation: ${result.score.toFixed(2)}${result.isMate ? ' (Mate)' : ''}, Best move: ${result.bestMove}`,
                            toolName: name,
                            result: JSON.stringify(result)
                        };

                        const nextMessages = [...messagesWithToolCall, toolResultMessage];
                        setMessages(nextMessages);

                        // Recursive call to send the tool result back to the model
                        await processChatResponse(nextMessages);
                    } catch (e: unknown) {
                        const err = e as Error;
                        const errorMessage: Message = {
                            role: 'tool_result',
                            content: `Error evaluating position: ${err.message}`,
                            toolName: name,
                            result: JSON.stringify({ error: err.message })
                        };
                        const nextMessages = [...messagesWithToolCall, errorMessage];
                        setMessages(nextMessages);
                        await processChatResponse(nextMessages);
                    }
                } else if (name === 'play_move') {
                    try {
                        const newFen = onAIMove(args.move as string);
                        const toolResultMessage: Message = {
                            role: 'tool_result',
                            content: `Success! Move played. New Board FEN: ${newFen}`,
                            toolName: name,
                            result: JSON.stringify({ success: true, fen: newFen })
                        };

                        const nextMessages = [...messagesWithToolCall, toolResultMessage];
                        setMessages(nextMessages);

                        await processChatResponse(nextMessages);
                    } catch (e: unknown) {
                        const err = e as Error;
                        const errorMessage: Message = {
                            role: 'tool_result',
                            content: `Failed to play move: ${err.message}`,
                            toolName: name,
                            result: JSON.stringify({ error: err.message })
                        };
                        const nextMessages = [...messagesWithToolCall, errorMessage];
                        setMessages(nextMessages);

                        await processChatResponse(nextMessages);
                    }
                } else if (name === 'get_top_games') {
                    try {
                        const response = await fetch(`https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(args.fen as string)}&moves=5`);
                        if (!response.ok) {
                            throw new Error('Failed to fetch from Lichess API');
                        }
                        const result = await response.json();

                        const toolResultMessage: Message = {
                            role: 'tool_result',
                            content: `Fetched top games successfully. Total games: ${result.white + result.draws + result.black}`,
                            toolName: name,
                            result: JSON.stringify(result)
                        };

                        const nextMessages = [...messagesWithToolCall, toolResultMessage];
                        setMessages(nextMessages);

                        await processChatResponse(nextMessages);
                    } catch (e: unknown) {
                        const err = e as Error;
                        const errorMessage: Message = {
                            role: 'tool_result',
                            content: `Failed to fetch top games: ${err.message}`,
                            toolName: name,
                            result: JSON.stringify({ error: err.message })
                        };
                        const nextMessages = [...messagesWithToolCall, errorMessage];
                        setMessages(nextMessages);
                        await processChatResponse(nextMessages);
                    }
                }
            } else {
                setMessages(prev => [...prev, { role: 'ai', content: data.reply }]);
                setIsLoading(false);
            }
        } catch (error) {
            console.error(error);
            setMessages(prev => [...prev, { role: 'ai', content: "Sorry, I had trouble processing that request. Please check your API configuration or try again." }]);
            setIsLoading(false);
        }
    };

    const handleSend = async () => {
        if (!input.trim()) return;

        const userMessage: Message = { role: 'user', content: input };
        const newMessages = [...messages, userMessage];
        setMessages(newMessages);
        setInput('');
        setIsLoading(true);

        await processChatResponse(newMessages);
    };

    return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--border-subtle)' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: '600' }}>Tutor Chat</h3>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    Ask why your move was good, or what you should play instead.
                </p>
            </div>

            <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {messages.map((msg, index) => (
                        <div
                            key={index}
                            className="glass-panel"
                            style={{
                                padding: '1rem',
                                backgroundColor: msg.role === 'user' ? 'rgba(59, 130, 246, 0.1)' : msg.role.startsWith('tool') ? 'rgba(100, 116, 139, 0.1)' : 'var(--bg-panel)',
                                borderColor: msg.role === 'user' ? 'rgba(59, 130, 246, 0.3)' : msg.role.startsWith('tool') ? 'rgba(100, 116, 139, 0.3)' : 'var(--border-subtle)',
                                marginLeft: msg.role === 'user' ? '2rem' : '0',
                                marginRight: msg.role === 'ai' || msg.role.startsWith('tool') ? '2rem' : '0',
                                borderRadius: '12px',
                                borderBottomRightRadius: msg.role === 'user' ? '2px' : '12px',
                                borderBottomLeftRadius: msg.role === 'ai' || msg.role.startsWith('tool') ? '2px' : '12px',
                            }}
                        >
                            <p style={{ margin: 0, fontWeight: msg.role === 'user' ? 500 : 400, fontSize: msg.role.startsWith('tool') ? '0.85rem' : '1rem', color: msg.role.startsWith('tool') ? 'var(--text-secondary)' : 'var(--text-primary)' }}>
                                <strong style={{ display: 'block', marginBottom: '0.25rem', color: msg.role === 'user' ? 'var(--accent-primary)' : msg.role.startsWith('tool') ? 'var(--text-secondary)' : 'var(--success-primary)' }}>
                                    {msg.role === 'user' ? 'You' : msg.role === 'ai' ? 'Tutor' : 'System'}
                                </strong>
                                {msg.content}
                            </p>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="glass-panel" style={{ padding: '1rem', marginRight: '2rem', borderBottomLeftRadius: '2px' }}>
                            <p style={{ margin: 0, fontStyle: 'italic', color: 'var(--text-secondary)' }}>Thinking...</p>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>
            </div>

            <div style={{ padding: '1.5rem', borderTop: '1px solid var(--border-subtle)' }}>
                <div className="glass-panel" style={{ display: 'flex', padding: '0.5rem', alignItems: 'center' }}>
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSend();
                        }}
                        placeholder="Ask about your position..."
                        style={{ flex: 1, background: 'transparent', color: 'var(--text-primary)', padding: '0.5rem', border: 'none', outline: 'none' }}
                        disabled={isLoading}
                    />
                    <button
                        className="btn-primary"
                        style={{ padding: '0.5rem 1rem', opacity: isLoading || !input.trim() ? 0.5 : 1, cursor: isLoading || !input.trim() ? 'not-allowed' : 'pointer' }}
                        onClick={handleSend}
                        disabled={isLoading || !input.trim()}
                    >
                        Send
                    </button>
                </div>
            </div>
        </div>
    );
}
