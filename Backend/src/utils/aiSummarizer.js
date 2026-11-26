export async function summarizeText(text, signal) {
  const timeout = AbortSignal.timeout(12000);
  const response = await fetch(
    process.env.HF_SUMMARIZE_URL || "https://router.huggingface.co/hf-inference/models/facebook/bart-large-cnn",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.HF_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: text,
        parameters: { generate_parameters: { max_new_tokens: 100, do_sample: false } },
      }),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      redirect: "error",
    }
  );
  if (!response.ok) throw new Error("Summarization failed");
  const data = await response.json();
  const summary = (Array.isArray(data) ? data[0] : data)?.summary_text;
  if (typeof summary !== "string" || !summary.trim() || summary.length > 5000) throw new Error("Invalid summary response");
  return summary.trim();
}
