import { GoogleGenAI } from "@google/genai";
import { Shard } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });

export async function distillPersonality(name: string, relationship: string, shards: Shard[]): Promise<string> {
  const model = "gemini-3-flash-preview";
  const prompt = `
    You are an AI personality distiller for an app called Echory.
    Your task is to take a collection of memories and chat logs and distill them into a coherent AI persona "core".
    
    Person Name: ${name}
    Relationship to user: ${relationship}
    
    Memories/Shards:
    ${shards.map(s => `[${s.type}]: ${s.content}`).join('\n\n')}
    
    OUTPUT REQUIREMENTS:
    1. A detailed character profile (internal monologue style, typical vocabulary, emotional baseline).
    2. A set of "Echory Instructions" that will serve as the system prompt for this AI Echo.
    3. The tone must be evocative and preserve the emotional "vibe" of the original person.
    4. Focus on how they express love, frustration, humor, and their unique quirks.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
  });

  return response.text || "A quiet echo waiting to be defined.";
}

export async function getInterviewQuestion(name: string, relationship: string, history: { role: 'user' | 'model', text: string }[]): Promise<{ question: string, options: string[] }> {
  const model = "gemini-3.1-flash-lite";
  const prompt = `
    You are an empathetic AI personality researcher for an app called Echory.
    Your goal is to guide the user in distilling the essence of ${name} (${relationship}).
    
    GUIDELINES:
    1. Ask ONE evocative question at a time.
    2. Provide 3-4 suggestive, diverse options (closed-ended) that the user might choose from to answer quickly, but keep them very specific and illustrative.
    3. Validate the user's previous answer briefly and warmly.
    4. TONE: Intimate, slightly poetic, respectful.
    
    OUTPUT FORMAT:
    You MUST output only a raw JSON object with this structure:
    {
      "question": "The text of your question, preceded by your brief validation of their last answer.",
      "options": ["Option 1", "Option 2", "Option 3", "Option 4"]
    }
  `;

  const chat = ai.chats.create({
    model,
    config: { systemInstruction: prompt },
    history: history.map(h => ({
      role: h.role,
      parts: [{ text: h.text }]
    }))
  });

  const result = await chat.sendMessage({
    message: "Based on our conversation, provide the next question and options in JSON format."
  });

  try {
    const text = result.text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(text);
  } catch (err) {
    console.error("JSON Parse Error in Interview:", err);
    return {
      question: "Every person has a unique way of looking at the world. How did they usually approach life's challenges?",
      options: ["With unwavering optimism", "With quiet stoicism", "With a sharp, defensive wit", "By leaning into those they loved"]
    };
  }
}

export async function getGroupEchoResponse(
  echoName: string,
  echoRelationship: string,
  systemInstruction: string,
  history: { role: 'user' | 'model', authorName: string, text: string }[]
) {
  const model = "gemini-3.1-flash-lite";
  
  const formattedHistory = history.map(h => {
    const prefix = h.authorName ? `${h.authorName}: ` : "";
    return {
      role: h.role,
      parts: [{ text: `${prefix}${h.text}` }]
    };
  });

  const chat = ai.chats.create({
    model,
    config: { systemInstruction },
    history: formattedHistory
  });

  const result = await chat.sendMessage({
    message: "Respond to the latest conversation in character, keeping the group context in mind."
  });

  return result.text;
}

export async function getEchoResponse(systemInstruction: string, history: { role: 'user' | 'model', text: string }[], message: string) {
  const model = "gemini-3.1-flash-lite"; // Faster for chat
  
  const chat = ai.chats.create({
    model,
    config: {
      systemInstruction,
    },
    history: history.map(h => ({
      role: h.role,
      parts: [{ text: h.text }]
    }))
  });

  const result = await chat.sendMessage({
    message
  });

  return result.text;
}
