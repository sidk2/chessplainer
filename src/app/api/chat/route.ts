import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

let aiClient: GoogleGenAI | null = null;
try {
    // Check if API key exists in environment
    if (process.env.GEMINI_API_KEY) {
        aiClient = new GoogleGenAI({});
    }
} catch (e) {
    console.warn("Failed to initialize Google Gen AI client. Check if API keys are set.");
}

export async function POST(req: Request) {
    try {
        const { messages, fen } = await req.json();

        if (!aiClient) {
            return NextResponse.json({
                isToolCall: false,
                reply: `(Mock Mode - Missing GEMINI_API_KEY) You are in mock mode. To get real AI advice and tool calling, set the GEMINI_API_KEY in your .env file.`
            });
        }

        const systemInstruction = `
You are an expert chess tutor. Your goal is to help a student improve their chess game.
The student is asking you a question about the current game.

=== Game Context ===
Current FEN: ${fen}

=== Instructions ===
Provide a helpful, educational response to the student. Explain *why* certain moves are good or bad based on pawn structure, piece activity, king safety, tactics, and the current evaluation.
You MUST use the 'analyze_position' tool to evaluate the current FEN or any FEN you want to explore.
You MAY use the 'play_move' tool to visually demonstrate a move or a variation on the student's chessboard. This is highly encouraged when you are recommending a specific move.
You MAY use the 'get_top_games' tool to check the Lichess Masters Database to see what top players have played in this position, their frequencies, and their scores. Mention historical data if it is relevant.
Keep your answer concise (1-2 paragraphs). Do not output markdown, just plain text.
`;

        const formattedMessages = messages.map((msg: any) => {
            if (msg.role === 'user' || msg.role === 'ai') {
                return {
                    role: msg.role === 'ai' ? 'model' : 'user',
                    parts: [{ text: msg.content }]
                };
            } else if (msg.role === 'tool_call') {
                return {
                    role: 'model',
                    parts: [{ functionCall: msg.functionCall }]
                };
            } else if (msg.role === 'tool_result') {
                let parsedResponse = {};
                try {
                    parsedResponse = msg.result ? JSON.parse(msg.result) : {};
                } catch {
                    parsedResponse = { error: msg.result };
                }
                return {
                    role: 'user',
                    parts: [{ functionResponse: { name: msg.toolName, response: parsedResponse } }]
                };
            }
            return null;
        }).filter(Boolean);

        const response = await aiClient.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: formattedMessages,
            config: {
                systemInstruction,
                tools: [{
                    functionDeclarations: [
                        {
                            name: 'analyze_position',
                            description: 'Evaluates a chess position using the Stockfish engine.',
                            parameters: {
                                type: Type.OBJECT,
                                properties: {
                                    fen: {
                                        type: Type.STRING,
                                        description: 'The FEN string of the position to analyze.'
                                    },
                                    depth: {
                                        type: Type.INTEGER,
                                        description: 'The depth to search to. Default is 15. Max is 20.'
                                    }
                                },
                                required: ['fen']
                            }
                        },
                        {
                            name: 'play_move',
                            description: 'Plays a move on the user\'s actual chessboard to demonstrate a variation.',
                            parameters: {
                                type: Type.OBJECT,
                                properties: {
                                    move: {
                                        type: Type.STRING,
                                        description: 'The move to play in SAN or UCI format (e.g., "e4", "Nf3", "e2e4").'
                                    }
                                },
                                required: ['move']
                            }
                        },
                        {
                            name: 'get_top_games',
                            description: 'Fetches statistics from the Lichess Masters Database for a given FEN, showing the most frequently played moves and their win/draw/loss rates.',
                            parameters: {
                                type: Type.OBJECT,
                                properties: {
                                    fen: {
                                        type: Type.STRING,
                                        description: 'The FEN string of the position to query.'
                                    }
                                },
                                required: ['fen']
                            }
                        }
                    ]
                }]
            }
        });

        if (response.functionCalls && response.functionCalls.length > 0) {
            return NextResponse.json({
                isToolCall: true,
                functionCall: response.functionCalls[0]
            });
        }

        return NextResponse.json({
            isToolCall: false,
            reply: response.text
        });
    } catch (error) {
        console.error('API Chat Route Error:', error);
        return NextResponse.json(
            { error: 'An error occurred while communicating with the AI' },
            { status: 500 }
        );
    }
}
