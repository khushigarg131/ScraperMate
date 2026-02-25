import { ExecutionEnvironment } from "@/types/executor";
import { ExtractDataWithAITask } from "../task/ExtractDataWithAI";
import prisma from "@/lib/prisma";
import { symmetricDecrypt } from "@/lib/encryption";
import { GoogleGenAI } from "@google/genai";

export async function ExtractDataWithAIExecutor(
  environment: ExecutionEnvironment<typeof ExtractDataWithAITask>
): Promise<boolean> {
  try {
    const credentials = environment.getInput("Credentials");
    if (!credentials) {
      environment.log.error("Input Credentials is required");
      return false;
    }
    const promt = environment.getInput("Prompt");
    if (!promt) {
      environment.log.error("Input Prompt is required");
      return false;
    }
    const content = environment.getInput("Content");
    if (!content) {
      environment.log.error("Input Content is required");
      return false;
    } // Extract API key from credentials (now properly formatted by credential system)
    let apiKey: string;
    try {
      // Try to parse as JSON first (for structured API credentials)
      const apiConfig = JSON.parse(credentials);
      apiKey = apiConfig.apiKey || apiConfig.key;

      if (!apiKey) {
        environment.log.error("API key not found in structured credentials");
        return false;
      }
    } catch {
      // If parsing fails, treat credentials as plain API key string
      apiKey = credentials;
    }

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `${content}\n\n${promt}`,
      config: {
        systemInstruction:
          "You are a webscraper helper that extracts data from HTML or text. You will be given a piece of text or HTML content as input and also the prompt with the data you have to extract. The response should always be only the extracted data as a JSON array or object, without any additional words or explanations. Analyze the input carefully and extract data precisely based on the prompt. If no data is found, return an empty JSON array. Work only with the provided content and ensure the output is always a valid JSON array without any surrounding text",
        temperature: 1,
      },
    });
    environment.log.info(
      `Prompt tokens: ${response.usageMetadata?.promptTokenCount}`
    );
    environment.log.info(
      `Completion tokens: ${response.usageMetadata?.candidatesTokenCount}`
    );
    const result = response.text;
    if (!result) {
      environment.log.error("Empty response from AI");
      return false;
    }
    environment.setOutput("Extracted data", result);
    return true;
  } catch (e: any) {
    environment.log.error(e.message);
    return false;
  }
}
