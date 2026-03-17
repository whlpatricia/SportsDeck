import { GoogleGenAI } from "@google/genai";

// The client gets the API key from the environment variable `GEMINI_API_KEY`.
const ai = new GoogleGenAI({});

export async function useGemini(prompt: string) {
  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-lite-preview",
    contents: prompt,
  });
  return response.text;
}

export async function useGeminiToModerate(data: string) {
  if (!data || data.trim().length === 0) {
    return JSON.stringify({ toxicity_score: 0, reason: "" });
  }

  const prompt = `
    You are the moderator of a sports website.
    Check if the following data is inappropriate:
    "${data}"
    Return a JSON of the following format:
    {
      "toxicity_score": <int: out of 10, >6 is toxic>,
      "reason": <str: short description of why it is inappropriate>,
    }
    Do not return any extra text.
  `;
  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-lite-preview",
    contents: prompt,
  });
  
  let text = response.text ? response.text.trim() : "";
  
  // Strip markdown code blocks if present
  if (text.startsWith("```")) {
    text = text.replace(/^```(json)?\n?/, "").replace(/\n?```$/, "");
  }
  
  return text;
}

export async function getPostSentiment(content: string, context: string) {
  const prompt = `
    You are a sentiment analysis expert for a sports forum.
    Analyze the sentiment of the following post content given the provided context.
    
    Context: ${context}
    
    Post Content: "${content}"

    Return only a float between -1.0 (extremely negative/angry/frustrated) and 1.0 (extremely positive/joyful/excited).
    0.0 represents a purely neutral or factual statement.
    Do not return any other text or explanation.
  `;
  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-lite-preview",
    contents: prompt,
  });
  const text = response.text? response.text.trim() : "0.0";
  const sentiment = parseFloat(text);
  return isNaN(sentiment) ? 0.0 : sentiment;
} 
