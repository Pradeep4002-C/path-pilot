export async function summarizeText(text) {
  const response = await fetch(
    process.env.HF_SUMMARIZE_URL || "https://router.huggingface.co/hf-inference/models/facebook/bart-large-cnn",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.HF_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ inputs: text, parameters: { max_length: 150, do_sample: false } }),
      signal: AbortSignal.timeout(12000),
    }
  );
  if (!response.ok) throw new Error("Summarization failed");
  const data = await response.json();
  const summary = data[0]?.summary_text;
  if (typeof summary !== "string" || !summary.trim()) throw new Error("Invalid summary response");
  return summary;
}
