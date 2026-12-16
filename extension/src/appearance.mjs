function applyTheme(value) {
  document.documentElement.style.colorScheme = ["light", "dark"].includes(value) ? value : "light dark";
}

if (chrome.storage?.local) {
  chrome.storage.local.get("appearance").then(({ appearance }) => applyTheme(appearance));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.appearance) applyTheme(changes.appearance.newValue);
  });
}
