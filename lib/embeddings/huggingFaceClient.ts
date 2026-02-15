import { HfInference } from "@huggingface/inference";

const MODEL = "sentence-transformers/all-MiniLM-L6-v2";

let clientInstance: HfInference | null = null;

function getClient(): HfInference {
  if (clientInstance) return clientInstance;

  const apiKey = process.env.HUGGINGFACE_API_KEY;
  if (!apiKey) {
    throw new Error(
      "HUGGINGFACE_API_KEY is not set. Add it to .env.local to enable semantic search."
    );
  }
  clientInstance = new HfInference(apiKey);
  return clientInstance;
}

/**
 * Embed a single text string (used at query time).
 * Returns a 384-dimension float array.
 */
export async function embedText(text: string): Promise<number[]> {
  const client = getClient();
  const result = await client.featureExtraction({
    model: MODEL,
    inputs: text,
  });
  // The API returns number[] for a single string input
  return result as unknown as number[];
}

/**
 * Embed an array of texts in a single API call (used during seeding).
 * HF Inference API supports batch inputs natively.
 * Returns one embedding per input text.
 */
export async function embedBatch(texts: string[]): Promise<number[][]> {
  const client = getClient();
  const result = await client.featureExtraction({
    model: MODEL,
    inputs: texts,
  });
  return result as unknown as number[][];
}
