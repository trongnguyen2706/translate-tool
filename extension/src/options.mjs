import "./appearance.mjs";
const $ = (selector) => document.querySelector(selector);
const fields = ["appOrigin", "supabaseUrl", "supabaseAnonKey", "googleClientId", "manifestUrl"];

function showAccount(email) {
  $("#account").textContent = email || "Sign in to save and sync words.";
  $("#signOut").hidden = !email;
  $("#signIn").hidden = Boolean(email);
}

async function load() {
  const stored = await chrome.storage.local.get([...fields, "appearance", "youtubeEnabled", "account"]);
  for (const field of fields) if (stored[field]) $(`#${field}`).value = stored[field];
  $("#youtubeEnabled").checked = stored.youtubeEnabled !== false;
  $("#appearance").value = stored.appearance ?? "system";
  $("#advanced").open = !stored.appOrigin;
  showAccount(stored.account?.email);
}

$("#appearance").addEventListener("change", async (event) => {
  await chrome.storage.local.set({ appearance: event.target.value });
  $("#status").textContent = "Appearance saved.";
});

$("#settings").addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(fields.map((field) => [field, $(`#${field}`).value.trim()]));
  await chrome.storage.local.set({ ...values, youtubeEnabled: $("#youtubeEnabled").checked });
  $("#status").textContent = "Settings saved.";
});

$("#signIn").addEventListener("click", async () => {
  $("#status").textContent = "Opening Google sign-in…";
  const values = Object.fromEntries(fields.map((field) => [field, $(`#${field}`).value.trim()]));
  const result = await chrome.runtime.sendMessage({ protocol: 1, type: "sign-in", config: values });
  if (result.ok) showAccount(result.data?.email);
  $("#status").textContent = result.ok ? `Signed in as ${result.data.email}.` : result.error;
});

$("#signOut").addEventListener("click", async () => {
  const result = await chrome.runtime.sendMessage({ protocol: 1, type: "sign-out" });
  if (result.ok) showAccount(result.data?.email);
  $("#status").textContent = result.ok ? "Signed out. The previous account's pending saves have been kept." : result.error;
});

void load();
