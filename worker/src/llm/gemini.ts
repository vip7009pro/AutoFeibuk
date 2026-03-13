import { GoogleGenerativeAI } from "@google/generative-ai";

export async function rewriteVietnamesePost(params: { original: string; sourcePageName: string }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("gemini_api_key_missing");

  const modelName = process.env.GEMINI_MODEL ?? "gemini-1.5-flash";

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: modelName });

  const prompt = [
    "Rewrite the following Facebook post in Vietnamese.",
    "Requirements:",
    "- Keep the same meaning",
    "- Change sentence structure",
    "- Avoid copying phrases",
    "- Make the writing natural and engaging",
    "- Do not exaggerate",
    "- Keep factual information",
    "- 120–200 words maximum",
    "At the end add:",
    `\"Nguồn: ${params.sourcePageName}\"`,
    "Content:",
    params.original,
    "Return only the rewritten text."
  ].join("\n");

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  return text.trim();
}
