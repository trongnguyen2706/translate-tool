export async function requestJson(url, options = {}, timeoutMs = 45_000) {
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal });
    let data;
    try { data = await response.json(); }
    catch {
      if (signal.aborted) throw new Error("The request timed out. Please try again.");
      throw new Error(`Invalid server response (HTTP ${response.status}). Check that Phrasebook is running.`);
    }
    if (!response.ok) throw new Error(data?.error || `Request failed (HTTP ${response.status})`);
    return data;
  } catch (error) {
    if (signal.aborted) throw new Error("The request timed out. Please try again.");
    if (error instanceof TypeError) throw new Error("Cannot connect to Phrasebook. Check your connection and run npm run dev if using localhost.");
    throw error;
  }
}

export async function googleTranslate(text, direction) {
  const [source, target] = direction.split("-");
  const url = new URL("https://translate.googleapis.com/translate_a/single");
  url.search = new URLSearchParams({ client: "gtx", sl: source, tl: target, dt: "t", q: text });
  const data = await requestJson(url, { credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" }, 4_000);
  const segments = data?.[0];
  if (!Array.isArray(segments) || segments.some((segment) => !Array.isArray(segment) || typeof segment[0] !== "string")) {
    throw new Error("Google Translate returned an invalid result");
  }
  const translation = segments.map(([translated]) => translated).join("").trim();
  if (!translation) throw new Error("Google Translate returned an empty result");
  return translation;
}
