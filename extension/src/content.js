(() => {
  if (window.__phrasebookContentStarted) return;
  window.__phrasebookContentStarted = true;

  const PROTOCOL = 1;
  const isYouTube = location.hostname === "www.youtube.com";
  const videoContext = { video: null, pausedByUs: false, pausedAt: 0 };
  const observedVideos = new WeakSet();
  const state = { config: {}, popup: null, activeWord: null, closeTimer: 0, sequence: 0, selection: null, selectionDirty: false, selectionAtPointerDown: "", lastSelectionSignature: "", ignoreClickUntil: 0, hoverWord: null, hoverFrame: 0, hoverPoint: null, pointer: null, pointerVersion: 0 };
  const host = document.createElement("div");
  host.id = "phrasebook-extension-root";
  host.lang = "en";
  // Keep the overlay out of the player's stacking context in normal/theater view.
  host.style.cssText = "all:initial!important;position:fixed!important;inset:0!important;display:block!important;z-index:2147483647!important;pointer-events:none!important;isolation:isolate!important;";
  (document.documentElement || document.body).append(host);
  const shadow = host.attachShadow({ mode: "open" });

  const rootStyle = document.createElement("style");
  rootStyle.textContent = `
    :host { color-scheme: light dark; }
    * { box-sizing: border-box; }
    .pbx-action { position:absolute; pointer-events:auto; padding:7px 12px; border:1px solid var(--edge); border-radius:8px; background:var(--tint); color:var(--accent); box-shadow:0 5px 18px #0f172a22; font:600 13px/1.2 system-ui,sans-serif; cursor:pointer; }
    .pbx-card {
      position:absolute; z-index:1; isolation:isolate; display:flex; flex-direction:column;
      width:min(354px,calc(100vw - 24px)); max-height:min(520px,calc(100vh - 24px));
      padding:42px 7px 7px; overflow:clip; overflow-wrap:anywhere; container-type:inline-size; pointer-events:auto;
      border:1px solid #b9d6ffb8; border-radius:30px;
      background:linear-gradient(155deg,#244887,#152e64 28%,#689bf1 62%,#cadeff) local #142c59;
      color:var(--text); text-shadow:none; box-shadow:0 12px 32px #061b4940,inset 0 2px 4px #a9cdfb66;
      font:14px/1.5 system-ui,sans-serif;
      --inside:light-dark(#ecf1ff,#15243e);
    }
    .pbx-body {
      position:relative; flex:1 1 auto; min-height:0; overflow:auto; overflow-anchor:none;
      overscroll-behavior:contain; border-radius:23px 23px 0 0;
      background:linear-gradient(light-dark(#d9e7ff,#213b64),var(--inside) 104px) var(--inside);
      box-shadow:inset 0 1px 1px var(--rim);
    }
    .pbx-body,.pbx-choices,.pbx-status { scrollbar-width:auto; scrollbar-color:auto; }
    :is(.pbx-body,.pbx-choices,.pbx-status)::-webkit-scrollbar { width:10px; }
    :is(.pbx-body,.pbx-choices,.pbx-status)::-webkit-scrollbar-button { display:none; }
    :is(.pbx-body,.pbx-choices,.pbx-status)::-webkit-scrollbar-track { background:transparent; margin-block:6px; }
    .pbx-body::-webkit-scrollbar-track { margin-top:22px; }
    :is(.pbx-body,.pbx-choices,.pbx-status)::-webkit-scrollbar-thumb {
      border:3px solid transparent; border-radius:10px;
      background:light-dark(#8299c3,#617ea9) padding-box;
    }
    :is(.pbx-body,.pbx-choices,.pbx-status)::-webkit-scrollbar-thumb:hover { background-color:var(--focus); }
    .pbx-status,.pbx-foot { flex-shrink:0; background:var(--inside); }
    .pbx-head {
      padding:17px 20px 0; border-radius:24px 24px 0 0;
    }
    .pbx-term { margin:0; font-size:28px; line-height:1.2; letter-spacing:-.03em; font-weight:700; overflow-wrap:anywhere; }
    .pbx-meta { margin-top:4px; color:var(--sub); font-size:15px; }
    .pbx-pos { display:inline-block; margin-top:9px; padding:2px 11px; border-radius:20px; background:light-dark(#ccdeff,#294974); color:var(--accent); font-size:13px; font-weight:600; }
    .pbx-close { position:absolute; top:5px; right:11px; width:32px; height:32px; border:0; border-radius:50%; background:transparent; color:white; font:22px/1 system-ui,sans-serif; cursor:pointer; }
    .pbx-content { padding:10px 20px; }
    .pbx-definition { margin:0; color:var(--text); font-size:18px; font-weight:600; overflow-wrap:anywhere; }
    .pbx-card > :last-child { border-radius:0 0 23px 23px; }
    .pbx-form { margin:0 0 9px; padding-left:9px; border-left:2px solid var(--focus); color:var(--sub); font-size:12px; }
    .pbx-example-label { display:block; margin-bottom:3px; font-weight:650; }
    .pbx-example { margin:11px 0 0; padding-top:12px; border-top:1px solid #809ac652; color:var(--sub); font-size:14px; font-style:italic; }
    .pbx-missing { margin:10px 0 0; color:var(--sub); font-size:12px; }
    .pbx-sense { width:100%; margin:0 0 10px; padding:7px 9px; border:1px solid var(--edge); border-radius:7px; background:var(--paper); color:var(--text); font:13px system-ui,sans-serif; }
    .pbx-choices { max-height:190px; overflow-y:auto; overflow-x:hidden; margin:0 0 12px; padding:3px; border:1px solid var(--edge); border-radius:8px; }
    .pbx-choice { display:block; width:100%; margin:0; padding:9px; border:0; border-bottom:1px solid var(--edge); background:var(--paper); color:var(--text); text-align:left; white-space:normal; overflow-wrap:anywhere; font:13px/1.45 system-ui,sans-serif; cursor:pointer; }
    .pbx-choice[aria-pressed=true] { background:var(--tint); box-shadow:inset 3px 0 var(--focus); }
    .pbx-choice:hover,.pbx-choice:focus-visible { background:var(--tint); }
    .pbx-choice small { display:block; margin-bottom:3px; color:var(--sub); font-size:12px; }
    .pbx-choice-text { display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; }
    .pbx-source { margin:0 0 5px; color:var(--sub); font-size:12px; }
    .pbx-detail { border-top:1px solid var(--edge); padding:12px 20px; }
    /* Count the scrollbar as part of the right inset, including on overlay-scrollbar systems. */
    .pbx-head,.pbx-content,.pbx-detail { padding-right:calc(20px + 100% - 100cqw); }
    .pbx-detail h3 { margin:12px 0 4px; color:var(--focus); font-size:12px; letter-spacing:.07em; text-transform:uppercase; }
    .pbx-detail p,.pbx-detail ul { margin:4px 0; }
    .pbx-detail ul { padding-left:19px; }
    .pbx-foot { display:flex; gap:10px; padding:12px 20px 18px; }
    .pbx-btn { width:100%; min-height:42px; padding:8px 12px; border:1px solid var(--rim); border-radius:24px; background:light-dark(#dce6fc,#26416a); color:var(--text); font:600 14px/1.3 system-ui,sans-serif; cursor:pointer; }
    .pbx-foot button { flex:1 1 0; min-width:0; }
    .pbx-content > .pbx-btn:not(:first-child) { margin-top:10px; }
    .pbx-card[data-expanded=true] .pbx-foot { box-shadow:inset 0 1px var(--edge); }
    .pbx-primary { border-color:#ffffff30; background:var(--black); color:white; }
    .pbx-primary::before {
      content:""; display:inline-block; width:13px; height:16px; margin-right:7px; vertical-align:-3px;
      background:currentColor; clip-path:polygon(0 0,100% 0,100% 100%,50% 75%,0 100%,0 0,12% 10%,12% 83%,50% 64%,88% 83%,88% 10%,12% 10%);
    }
    .pbx-speak { display:inline-grid; place-items:center; padding:3px; margin-right:6px; vertical-align:middle; border:0; border-radius:50%; color:inherit; background:transparent; cursor:pointer; }
    .pbx-speak:hover { background:var(--tint); }
    .pbx-direction { position:absolute; top:12px; left:22px; font:500 12px/18px system-ui,sans-serif; color:#edf5ff; }
    .pbx-btn:disabled { opacity:.55; cursor:wait; }
    .pbx-status { max-height:18vh; overflow:auto; padding:8px 20px 0; color:var(--sub); font-size:12px; }
    .pbx-status[data-kind=error] { color:light-dark(#a32331,#ffaeb8); }
    .pbx-card[data-translated] .pbx-term { font-size:14px; font-weight:450; color:var(--sub); }
    .pbx-definition { white-space:pre-wrap; line-height:1.6; }
    .pbx-source { color:var(--accent); font-weight:600; }
    .pbx-btn:hover:enabled { background:var(--tint); }
    .pbx-close:hover { background:#ffffff24; }
    .pbx-primary:hover:enabled { background:#1d2c45; }
    .pbx-extra .pbx-btn { margin-top:8px; }
    .pbx-status:empty { padding:0; }
    .pbx-card :focus-visible,.pbx-action:focus-visible { outline:2px solid var(--focus); outline-offset:2px; }
    @media (prefers-reduced-motion:no-preference) {
      button { transition:background-color 140ms, transform 100ms var(--ease); }
      button:active:enabled { transform:scale(.98); }
      .pbx-primary[data-saved] { animation:saved 180ms var(--ease); }
      @keyframes saved { from { transform:scale(.96); opacity:.75; } }
    }
    @media (prefers-reduced-motion: reduce) { * { transition:none !important; } }
  `;
  shadow.append(rootStyle);

  async function send(type, values = {}) {
    try {
      const result = await chrome.runtime.sendMessage({ protocol: PROTOCOL, type, ...values });
      if (!result || typeof result.ok !== "boolean") throw new Error("Phrasebook was updated. Reload this page and try again.");
      return result;
    } catch (error) {
      if (/context invalidated|receiving end|message port closed/i.test(error.message ?? "")) throw new Error("Phrasebook was updated. Reload this page and try again.");
      throw error;
    }
  }

  function safeText(value) { return typeof value === "string" ? value : ""; }
  function modeLabel(mode) { return ({ "en-en": "English → English", "en-vi": "English → Vietnamese", "vi-en": "Vietnamese → English" })[mode] ?? "English → Vietnamese"; }

  function mountPoint() {
    return document.fullscreenElement || document.documentElement;
  }

  function repositionOverlay() {
    if (state.activeWord && state.popup) {
      if (state.activeWord.anchor?.isConnected) state.activeWord.rect = state.activeWord.anchor.getBoundingClientRect();
      place(state.activeWord.rect, state.popup, true);
    }
    const action = shadow.querySelector(".pbx-action");
    if (action && state.selection) place(state.selection.rect, action);
  }

  document.addEventListener("fullscreenchange", () => {
    if (!host.isConnected) return;
    const target = mountPoint();
    if (host.parentElement !== target) target.append(host);
    setHoverWord(null);
    requestAnimationFrame(repositionOverlay);
  });
  window.addEventListener("resize", repositionOverlay);

  function place(rect, box, reanchor = false) {
    const bounds = host.getBoundingClientRect();
    if (box === state.popup && state.activeWord) {
      const active = state.activeWord;
      const viewport = `${bounds.left}:${bounds.top}:${bounds.width}:${bounds.height}`;
      // Content may arrive in several independent responses. Anchor the top
      // once; growing definitions/status must not move the heading each time.
      if (!reanchor && active.position?.viewport === viewport) return;
      box.style.maxWidth = `${Math.max(0, bounds.width - 16)}px`;
      const width = box.offsetWidth;
      const reservedHeight = Math.min(320, Math.max(0, bounds.height - 16));
      const below = bounds.bottom - rect.bottom - 12;
      const above = rect.top - bounds.top - 12;
      const placement = below < reservedHeight && above > below ? "above" : "below";
      const left = Math.max(8, Math.min(rect.left - bounds.left + rect.width / 2 - width / 2, bounds.width - width - 8));
      const preferredTop = placement === "above" ? rect.top - bounds.top - reservedHeight - 12 : rect.bottom - bounds.top + 12;
      const top = Math.max(8, Math.min(preferredTop, bounds.height - reservedHeight - 8));
      const maxHeight = Math.max(0, Math.min(520, bounds.height - top - 8));
      Object.assign(box.style, { left: `${left}px`, top: `${top}px`, maxHeight: `${maxHeight}px`, minHeight: `${Math.min(reservedHeight, maxHeight)}px` });
      active.position = { viewport, left, top };
      return;
    }
    const width = box.offsetWidth || 340;
    const height = box.offsetHeight || 190;
    let left = rect.left - bounds.left + rect.width / 2 - width / 2;
    let top = rect.bottom - bounds.top + 12;
    left = Math.max(8, Math.min(left, bounds.width - width - 8));
    if (top + height > bounds.height - 8) top = rect.top - bounds.top - height - 12;
    top = Math.max(8, Math.min(top, bounds.height - height - 8));
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
  }

  function showLookupButton(rect, selectedText, context, caption = null) {
    if (state.isApp) return;
    const existing = shadow.querySelector(".pbx-action");
    if (existing) existing.remove();
    const button = document.createElement("button");
    button.className = "pbx-action";
    button.type = "button";
    button.textContent = "Look up";
    button.setAttribute("aria-label", `Look up ${selectedText}`);
    // Retain the native selection until click has consumed the captured text.
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", (event) => {
      event.preventDefault(); event.stopPropagation();
      const capture = { term: selectedText, context };
      if (caption) openFromWord(caption, capture, rect);
      else void openPopup(selectedText, rect, capture);
      button.remove();
    });
    shadow.append(button);
    place(rect, button);
  }

  function contextAround(selection, maxLength = 1000) {
    const node = selection?.anchorNode?.parentElement?.closest("p,li,blockquote,article,section,div") ?? document.body;
    return safeText(node?.textContent).replace(/\s+/g, " ").trim().slice(0, maxLength);
  }

  function elementForNode(node) {
    return node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
  }

  function isEditable(node) {
    return Boolean(elementForNode(node)?.closest("input,textarea,select,[contenteditable=true],[role=textbox]"));
  }

  function selectionSignature(selection) {
    if (!selection || selection.isCollapsed || !selection.rangeCount) return "";
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    return `${selection.toString()}|${Math.round(rect.left)}:${Math.round(rect.top)}:${Math.round(rect.width)}:${Math.round(rect.height)}`;
  }

  document.addEventListener("selectionchange", () => {
    const signature = selectionSignature(window.getSelection());
    if (signature !== state.lastSelectionSignature) {
      state.lastSelectionSignature = signature;
      state.selectionDirty = true;
    }
  }, true);

  document.addEventListener("mousedown", (event) => {
    if (event.composedPath().includes(host)) return;
    state.selectionDirty = false;
    state.ignoreClickUntil = 0;
    state.selectionAtPointerDown = selectionSignature(window.getSelection());
    shadow.querySelector(".pbx-action")?.remove();
  }, true);

  document.addEventListener("mouseup", (event) => {
    if (event.composedPath().includes(host)) return;
    const selection = window.getSelection();
    // Native double-click selection stops at a hyphen. Treat a caption token
    // as one word, while leaving deliberate drag selections unchanged.
    if (isYouTube && event.detail === 2 && selection && !selection.isCollapsed) {
      const start = elementForNode(selection.anchorNode)?.closest(".pbx-word");
      const end = elementForNode(selection.focusNode)?.closest(".pbx-word");
      const token = start ?? end;
      const selected = selection.toString().trim();
      // Chrome may include the following whitespace text node in a word selection.
      if (token && token === captionWordAt(event) && (!start || start === token) && (!end || end === token) && selected && token.textContent.includes(selected)) {
        const range = document.createRange();
        range.selectNodeContents(token);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
    const text = safeText(selection?.toString()).trim();
    const maxLength = state.config.mode === "en-en" ? 120 : 500;
    if (!text || text.length > maxLength || isEditable(selection.anchorNode)) {
      shadow.querySelector(".pbx-action")?.remove();
      state.selectionDirty = false;
      return;
    }
    if (!state.selectionDirty && selectionSignature(selection) === state.selectionAtPointerDown && event.detail < 2) return;
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    if (!rect.width && !rect.height) { state.selectionDirty = false; return; }
    const caption = isYouTube ? elementForNode(selection.anchorNode)?.closest(".ytp-caption-segment") : null;
    const context = caption ? captionContext() : contextAround(selection);
    state.selection = { term: text, context, rect };
    if (caption) state.ignoreClickUntil = Date.now() + 350;
    const selectedWord = elementForNode(selection.anchorNode)?.closest(".pbx-word");
    showLookupButton(rect, text, context, caption && selectedWord?.textContent === text ? selectedWord : caption);
    state.selectionDirty = false;
  }, true);

  function originalCaption(segment) {
    const saved = segment.getAttribute("data-pbx-original");
    return saved ?? segment.textContent ?? "";
  }

  function captionContext() {
    return [...document.querySelectorAll(".ytp-caption-segment")].map(originalCaption).join(" ").replace(/\s+/g, " ").trim().slice(0, 1000);
  }

  function makeInteractive(segment, text) {
    if (segment.getAttribute("data-pbx-wrapped") === "true" && originalCaption(segment) === text &&
        (segment.querySelector(".pbx-word") || !/[\p{L}\p{M}\p{N}]/u.test(text))) return;
    segment.setAttribute("data-pbx-original", text);
    segment.setAttribute("data-pbx-wrapped", "true");
    segment.replaceChildren();
    const pieces = text.match(/[\p{L}\p{M}\p{N}]+(?:['’\-\u2010\u2011][\p{L}\p{M}\p{N}]+)*|[^\p{L}\p{M}\p{N}]+/gu) ?? [text];
    for (const piece of pieces) {
      if (/^[\p{L}\p{M}\p{N}]/u.test(piece)) {
        const word = document.createElement("span");
        word.className = "pbx-word";
        word.tabIndex = 0;
        word.textContent = piece;
        word.dataset.pbxWord = piece;
        word.addEventListener("pointerenter", () => setHoverWord(word));
        segment.append(word);
      } else segment.append(document.createTextNode(piece));
    }
  }

  function activateCaptions() {
    if (state.config.youtubeEnabled === false) return;
    const segments = document.querySelectorAll(".ytp-caption-segment");
    for (const segment of segments) {
      if (segment.closest("#phrasebook-extension-root")) continue;
      // YouTube can reuse a segment and replace only its text between cues.
      const text = segment.textContent;
      if (text?.trim()) makeInteractive(segment, text);
    }
    if (state.hoverWord && !state.hoverWord.isConnected) setHoverWord(null);
  }

  document.addEventListener("pointermove", onLookupPointerMove, true);

  if (isYouTube) {
    let captionFrame = 0;
    const observer = new MutationObserver(() => {
      if (captionFrame || state.config.youtubeEnabled === false) return;
      captionFrame = requestAnimationFrame(() => {
        captionFrame = 0;
        activateCaptions();
      });
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    activateCaptions();
    document.addEventListener("yt-navigate-start", () => {
      videoContext.pausedByUs = false;
      closePopup(); setHoverWord(null);
      shadow.querySelector(".pbx-action")?.remove();
    });
    document.addEventListener("click", onCaptionClick, true);
    document.addEventListener("pointerout", (event) => { if (!event.relatedTarget) setHoverWord(null); }, true);
    document.addEventListener("mousedown", (event) => {
      if (event.target instanceof Element && event.target.closest(".pbx-word")) event.stopPropagation();
    }, true);
    document.addEventListener("dblclick", (event) => {
      if (!event.composedPath().includes(host) && captionWordAt(event)) {
        event.stopPropagation(); event.stopImmediatePropagation();
      }
    }, true);
    document.addEventListener("keydown", (event) => {
      if ((event.key === "Enter" || event.key === " ") && event.target instanceof Element && event.target.matches(".pbx-word")) {
        event.preventDefault(); openFromWord(event.target);
      }
    }, true);
  }

  function captionWordAt(event) {
    if (!(event.target instanceof Element) || !event.target.closest("#movie_player") || event.target.closest(".ytp-popup")) return null;
    const direct = event.target.closest(".ytp-caption-segment .pbx-word");
    if (direct) return direct;
    return [...document.querySelectorAll(".ytp-caption-segment .pbx-word")].find((candidate) =>
      [...candidate.getClientRects()].some((rect) => rect.width > 0 && rect.height > 0 && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom)
    ) ?? null;
  }

  function setHoverWord(word) {
    if (state.hoverWord === word) return;
    state.hoverWord?.classList.remove("pbx-hover");
    state.hoverWord = word;
    word?.classList.add("pbx-hover");
    document.querySelector("#movie_player")?.classList.toggle("pbx-word-target", Boolean(word));
  }

  function onLookupPointerMove(event) {
    const inOverlay = event.composedPath().includes(host);
    const point = { target: event.target, clientX: event.clientX, clientY: event.clientY };
    state.pointer = point;
    state.pointerVersion += 1;
    if (inOverlay || pointerOverLookup(point)) cancelClose();
    else scheduleClose();
    if (!isYouTube) return;
    state.hoverPoint = point;
    const direct = !inOverlay && event.target instanceof Element ? event.target.closest(".ytp-caption-segment .pbx-word") : null;
    if (inOverlay || direct) {
      cancelAnimationFrame(state.hoverFrame);
      state.hoverFrame = 0;
      setHoverWord(direct);
    } else if (!state.hoverFrame) {
      // Coalesce the fallback hit-test instead of cancelling every frame during fast motion.
      state.hoverFrame = requestAnimationFrame(() => {
        state.hoverFrame = 0;
        setHoverWord(captionWordAt(state.hoverPoint));
      });
    }
  }

  function onCaptionClick(event) {
    if (event.composedPath().includes(host)) return;
    const word = captionWordAt(event);
    if (!word) return;
    event.preventDefault(); event.stopPropagation();
    event.stopImmediatePropagation();
    if (Date.now() < state.ignoreClickUntil) return;
    shadow.querySelector(".pbx-action")?.remove();
    openFromWord(word);
  }

  function openFromWord(element, selected = null, rectOverride = null) {
    if (state.config.youtubeEnabled === false) return;
    const video = document.querySelector("#movie_player video.html5-main-video") || document.querySelector("video");
    if (!video) return;
    const word = selected?.term ?? element.dataset.pbxWord;
    const sentence = selected?.context ?? captionContext();
    if (state.popup && videoContext.video === video) {
      videoContext.video = video;
    } else {
      videoContext.video = video;
      videoContext.pausedByUs = !video.paused;
      videoContext.pausedAt = video.currentTime;
      if (!observedVideos.has(video)) {
        observedVideos.add(video);
        const release = () => { if (videoContext.video === video) videoContext.pausedByUs = false; };
        video.addEventListener("play", release);
        video.addEventListener("seeking", release);
      }
      if (!video.paused) video.pause();
    }
    void openPopup(word, rectOverride ?? element.getBoundingClientRect(), { term: word, context: sentence, pageUrl: location.href, pageTitle: document.title, videoTime: video.currentTime }, element);
  }

  async function openPopup(term, rect, capture, anchor = null) {
    cancelClose();
    const queryTerm = term;
    term = term.replace(/[\u2010\u2011]/g, "-");
    const mode = state.config.mode ?? "en-vi";
    state.activeWord?.anchor?.classList.remove("pbx-active");
    if (anchor?.matches(".pbx-word")) anchor.classList.add("pbx-active");
    state.activeWord = { term, queryTerm, rect, capture, mode, anchor, loading: true, openedPointerVersion: state.pointerVersion };
    const sequence = ++state.sequence;
    const fresh = !state.popup;
    if (fresh) createPopup();
    renderLoading(term);
    place(rect, state.popup);
    if (fresh && !matchMedia("(prefers-reduced-motion: reduce)").matches) state.popup.animate([{ opacity: 0.8 }, { opacity: 1 }], { duration: 150, easing: "ease-out" });
    let response;
    try {
      response = await send("lookup", { term, mode });
    } catch (error) {
      if (sequence !== state.sequence || state.popup === null) return;
      state.activeWord.loading = false;
      return showError(error instanceof Error ? error.message : "Dictionary lookup failed");
    }
    if (sequence !== state.sequence || state.popup === null) return;
    state.activeWord.loading = false;
    if (!response.ok) return showError(response.error);
    const lookup = response.data;
    const statusTerm = mode === "vi-en" && lookup.result?.senses?.[0]?.sourceTerm ? lookup.result.senses[0].sourceTerm : term;
    renderResult(lookup, { state: "unknown", items: [] });
    if (term.length <= 120 && statusTerm.length <= 120 && !lookup.translationError) void readSavedStatus(state.activeWord, statusTerm, mode);
  }

  function createPopup() {
    const card = document.createElement("section");
    card.className = "pbx-card";
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", "Phrasebook lookup");
    card.addEventListener("pointerenter", cancelClose);
    // Layout changes can fire pointerleave without any actual mouse movement.
    // Dismissal is driven only by document pointermove and rechecked on timeout.
    card.addEventListener("click", (event) => event.stopPropagation());
    shadow.append(card);
    state.popup = card;
    document.addEventListener("keydown", onEscape, true);
    document.addEventListener("pointerdown", onOutside, true);
  }

  function resetPopup(term, mode) {
    state.popup.innerHTML = '<div class="pbx-direction"></div><button class="pbx-close" aria-label="Close">×</button><div class="pbx-body"><div class="pbx-head"><h2 class="pbx-term"></h2></div></div>';
    state.popup.querySelector(".pbx-term").textContent = term;
    state.popup.querySelector(".pbx-direction").textContent = modeLabel(mode);
    state.popup.querySelector(".pbx-close").addEventListener("click", closePopup);
    return state.popup.querySelector(".pbx-body");
  }

  function renderLoading(term) {
    const body = resetPopup(term, state.activeWord.mode);
    body.insertAdjacentHTML("beforeend", '<div class="pbx-content"><p role="status">Looking up…</p></div>');
    state.popup.insertAdjacentHTML("beforeend", '<div class="pbx-foot"><button class="pbx-btn" disabled>Details</button><button class="pbx-btn pbx-primary" disabled>Save</button></div>');
  }

  async function readSavedStatus(active, term, mode) {
    const version = active.statusVersion = (active.statusVersion ?? 0) + 1;
    try {
      const result = await send("read-status", { term, mode });
      if (active !== state.activeWord || version !== active.statusVersion || !state.popup || !result.ok) return;
      updateSavedState(active.lookup, result.data);
    } catch { /* Local lookup remains usable when saved-word status is offline. */ }
  }

  function updateSavedState(lookup, saved) {
    const active = state.activeWord;
    active.saved = saved;
    if (active.saving || !lookup || !state.popup) return;
    const mode = lookup.mode ?? active.mode;
    const sense = active.selectedSense ?? lookup.result?.senses?.[0] ?? null;
    const savedItem = findSavedSense(saved, mode, sense, active.term);
    const existingBox = state.popup.querySelector(".pbx-existing");
    const items = !savedItem && saved.items?.length ? saved.items : [];
    const key = JSON.stringify(items.map(item => [item.id, item.meaning_en, item.meaning_vi]));
    if (existingBox && existingBox.dataset.items !== key) {
      existingBox.dataset.items = key;
      existingBox.replaceChildren();
      if (items.length) {
        const label = document.createElement("label"); label.textContent = "Save this meaning as";
        const existing = document.createElement("select"); existing.className = "pbx-sense"; existing.setAttribute("aria-label", "Link to an existing meaning");
        const fresh = document.createElement("option"); fresh.value = ""; fresh.textContent = "A separate meaning"; existing.append(fresh);
        for (const item of items) { const option = document.createElement("option"); option.value = item.id; option.textContent = `${item.meaning_en || item.meaning_vi} · existing`; existing.append(option); }
        existing.value = active.confirmedItemId ?? ""; existing.disabled = Boolean(active.enriching);
        existing.onchange = () => { active.confirmedItemId = existing.value || null; };
        label.append(existing); existingBox.append(label);
      }
    }
    const status = state.popup.querySelector(".pbx-status");
    const text = active.enrichmentStatus || (active.savedLocally ? "Saved locally · waiting to sync" : savedItem ? "This meaning is already in your library" : items.length ? "Another meaning of this word is in your library" : saved.state === "needs_auth" ? "Sign in to save and sync" : "");
    if (status.textContent !== text) status.textContent = text;
    status.dataset.kind = active.enrichmentError ? "error" : "";
    const save = state.popup.querySelector(".pbx-primary");
    const label = active.savedLocally ? "Saved" : savedItem ? savedItem.has_flashcard === false ? "Add flashcard" : "Add context" : "Save";
    if (save && save.textContent !== label) save.textContent = label;
  }

  function renderResult(lookup, saved) {
    const active = state.activeWord;
    active.lookup = lookup;
    active.saved = saved;
    if (active.saving) return; // Keep controls stable until the current click has finished saving.
    const mode = lookup.mode ?? state.config.mode ?? "en-vi";
    active.dataVersion = lookup.dataVersion ?? "";
    const result = lookup.result;
    const senses = result?.senses ?? [];
    const sense = active?.selectedSense ?? senses[0] ?? null;
    const translator = lookup.source === "google-translate" ? "Google Translate" : lookup.source === "ai-translation" ? "AI translation" : "";
    state.popup.toggleAttribute("data-translated", Boolean(translator));
    const tooLongToSave = active.term.length > 120 || (sense?.sourceTerm?.length ?? 0) > 120 || (sense?.definitions?.[0]?.length ?? 0) > 500;
    const scrollTop = state.popup.querySelector(".pbx-body")?.scrollTop ?? 0;
    const term = !translator && mode === "vi-en" && sense?.sourceTerm ? `${active.term} → ${sense.sourceTerm}` : active.term;
    const body = resetPopup(term, mode);
    const head = state.popup.querySelector(".pbx-head");
    if (sense?.ipa) {
      const ipa = document.createElement("div");
      ipa.className = "pbx-meta";
      ipa.textContent = sense.ipa;
      head.append(ipa);
    }
    if (sense?.partOfSpeech) {
      const part = document.createElement("span");
      part.className = "pbx-pos";
      part.textContent = sense.partOfSpeech;
      head.append(part);
    }
    const content = document.createElement("div");
    content.className = "pbx-content";
    const extra = document.createElement("div");
    extra.className = "pbx-extra";
    if (lookup.translationError) {
      const error = document.createElement("p");
      error.setAttribute("role", "alert");
      error.textContent = lookup.translationError;
      content.append(error, makeButton("Retry translation", "pbx-btn", () => {
        void openPopup(active.queryTerm, active.rect, active.capture, active.anchor);
      }));
    } else if (translator) {
      const source = document.createElement("p");
      source.className = "pbx-source";
      source.textContent = translator;
      const translation = document.createElement("p");
      translation.className = "pbx-definition";
      translation.lang = mode === "en-vi" ? "vi" : "en";
      translation.textContent = sense.definitions[0];
      content.append(source, translation);
    } else if (!senses.length) {
      const missing = document.createElement("p");
      missing.className = "pbx-missing";
      missing.textContent = lookup.missingPack ? "No dictionary installed for this mode." : "This word is not in the dictionary yet.";
      content.append(missing);
      if (lookup.missingPack) {
        const settings = makeButton("Install dictionary", "pbx-btn", () => { void send("open-manager").catch((error) => showError(error.message)); });
        content.append(settings);
      }
      const ai = makeButton("Fill with AI", "pbx-btn", () => requestEnrichment(active, mode, sense));
      ai.disabled = Boolean(active.enriching);
      if (active.enriching) ai.textContent = "AI is working…";
      content.append(ai);
    } else {
      if (senses.length > 1) {
        const choose = (item) => {
          active.selectedSense = item;
          active.meaningPickerOpen = false;
          active.savedLocally = false;
          active.confirmedItemId = null;
          active.enrichmentStatus = "";
          active.enrichmentError = false;
          renderResult(lookup, { state: "checking", items: [] });
          state.popup.querySelector('[aria-label="Choose a meaning"]')?.focus({ preventScroll: true });
          const savedTerm = mode === "vi-en" && active.selectedSense?.sourceTerm ? active.selectedSense.sourceTerm : active.term;
          void readSavedStatus(active, savedTerm, mode);
        };
        const toggle = makeButton(active.meaningPickerOpen ? "Close meanings" : "Other meanings", "pbx-btn pbx-sense", () => {
          cancelClose(); active.meaningPickerOpen = !active.meaningPickerOpen; renderResult(lookup, active.saved ?? saved);
          state.popup.querySelector(active.meaningPickerOpen ? ".pbx-choice" : '[aria-label="Choose a meaning"]')?.focus({ preventScroll: true });
        }, Boolean(active.enriching));
        toggle.setAttribute("aria-label", "Choose a meaning"); toggle.setAttribute("aria-expanded", String(Boolean(active.meaningPickerOpen)));
        content.append(toggle);
        if (active.meaningPickerOpen) {
          const choices = document.createElement("div"); choices.className = "pbx-choices"; choices.setAttribute("role", "group"); choices.setAttribute("aria-label", "Dictionary meanings");
          const initialCount = Math.max(1, Math.min(3, result.basicSenseCount ?? 3));
          const visible = active.showAllMeanings ? senses : senses.slice(0, initialCount);
          for (const item of visible) {
            const button = makeButton("", "pbx-choice", () => choose(item), Boolean(active.enriching));
            button.dataset.senseIndex = String(senses.indexOf(item)); button.setAttribute("aria-pressed", String(item === sense));
            const label = document.createElement("small"); label.textContent = [item.partOfSpeech, item.learner ? "Simple English" : "Dictionary", ...(item.usageLabels ?? []).slice(0, 2)].filter(Boolean).join(" · ");
            const text = document.createElement("span"); text.className = "pbx-choice-text"; text.textContent = item.definitions?.[0] ?? "Base meaning unavailable";
            button.append(label, text); choices.append(button);
          }
          if (senses.length > initialCount) choices.append(makeButton(active.showAllMeanings ? "Show fewer meanings" : `More dictionary meanings (${senses.length - initialCount})`, "pbx-choice", () => {
            active.showAllMeanings = !active.showAllMeanings; renderResult(lookup, active.saved ?? saved);
          }));
          content.append(choices);
        }
      }
      if (sense?.formNote) { const form = document.createElement("p"); form.className = "pbx-form"; form.textContent = sense.formNote; content.append(form); }
      const definition = document.createElement("p"); definition.className = "pbx-definition";
      if (sense?.learner) { const source = document.createElement("p"); source.className = "pbx-source"; source.textContent = "Simple English definition"; content.append(source); }
      definition.textContent = sense?.definitions?.[0] ?? (sense?.formStatus === "unresolved" ? `The meaning of ${sense.baseForm} is not available in this dictionary. You can fill it with AI.` : "No definition available");
      content.append(definition);
      if (sense?.examples?.[0]) { const example = document.createElement("p"); example.className = "pbx-example";
        if (sense.examplesFromBase) { const label = document.createElement("span"); label.className = "pbx-example-label"; label.textContent = `Example with ${sense.baseForm}`; example.append(label); }
        if (window.speechSynthesis) {
          const listen = makeButton("", "pbx-speak", () => {
            const speech = new SpeechSynthesisUtterance(sense.examples[0]);
            speech.lang = "en-US";
            speech.onerror = () => { if (active === state.activeWord) showError("Audio unavailable."); };
            window.speechSynthesis.speak(speech);
          });
          listen.setAttribute("aria-label", "Listen to example");
          listen.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4L5 9H2v6h3l6 5zM15 8q4 4 0 8M18 5q7 7 0 14"/></svg>';
          example.append(listen);
        }
        example.append(document.createTextNode(sense.examples[0]));
        content.append(example);
      }
      const missing = getMissing(sense);
      if (mode === "vi-en" && !sense?.sourceTerm) missing.push("English headword for flashcards (click Fill with AI)");
      if (missing.length) { const note = document.createElement("p"); note.className = "pbx-missing"; note.textContent = `Missing: ${missing.join(", ")}.`; extra.append(note); }
      extra.append(makeButton(active.enriching ? "AI is working…" : "Fill with AI", "pbx-btn", () => requestEnrichment(active, mode, sense), Boolean(active.enriching)));
    }
    if (tooLongToSave && !lookup.translationError) {
      const note = document.createElement("p");
      note.className = "pbx-missing";
      note.textContent = "Select a shorter phrase to save it to your library.";
      content.append(note);
    }
    const existingBox = document.createElement("div"); existingBox.className = "pbx-existing"; content.append(existingBox);
    body.append(content);

    const details = document.createElement("div"); details.className = "pbx-detail"; details.hidden = !active.expanded;
    if (extra.childElementCount) details.append(extra);
    if (sense && active.expanded) renderDetails(details, sense);
    body.append(details);
    const status = document.createElement("div"); status.className = "pbx-status"; status.setAttribute("role", "status");
    state.popup.append(status);

    const footer = document.createElement("div"); footer.className = "pbx-foot";
    if (!lookup.translationError) {
      if (translator) footer.append(makeButton("Copy", "pbx-btn", async () => {
        try {
          await navigator.clipboard.writeText(sense.definitions[0]);
          status.textContent = "Translation copied.";
        } catch {
          status.textContent = "Select the translation and press Ctrl+C to copy.";
        }
      }));
      if (!translator) footer.append(makeButton(active.expanded ? "Collapse" : "Details", "pbx-btn", () => {
        active.expanded = !active.expanded;
        renderResult(lookup, active.saved ?? saved);
        const panel = state.popup.querySelector(".pbx-body");
        const tools = panel.querySelector(".pbx-extra");
        if (!active.expanded) panel.scrollTop = 0;
        else if (tools && tools.offsetTop + tools.offsetHeight > panel.scrollTop + panel.clientHeight) {
          panel.scrollTop = panel.querySelector(".pbx-detail").offsetTop;
        }
        state.popup.querySelector(".pbx-foot button")?.focus({ preventScroll: true });
      }));
      if (!tooLongToSave) footer.append(makeButton("Save", "pbx-btn pbx-primary", () => saveWord(active, mode, sense, status, footer), Boolean(active.enriching)));
      if (footer.childElementCount) state.popup.append(footer);
    }
    state.popup.dataset.expanded = active.expanded ? "true" : "false";
    updateSavedState(lookup, saved);
    place(active.rect, state.popup);
    body.scrollTop = scrollTop;
  }

  function getMissing(sense) {
    const fields = [];
    if (!sense?.definitions?.length) fields.push("definition");
    if (!sense?.ipa) fields.push("IPA");
    if (!sense?.examples?.length) fields.push("examples");
    if (!sense?.synonyms?.length) fields.push("synonyms");
    if (!sense?.antonyms?.length) fields.push("antonyms");
    if (!sense?.collocations?.length) fields.push("collocations");
    return fields;
  }

  function findSavedSense(saved, mode, sense, queryTerm) {
    const items = Array.isArray(saved?.items) ? saved.items : [];
    const provider = mode === "en-en" ? "kaikki-en" : "kaikki-vi";
    if (sense?.id) {
      const byReference = items.find((item) => item.identity_refs?.some((ref) =>
        ref.provider === provider && ref.source_reference === sense.id && ref.dataset_version === (sense.dataVersion ?? state.activeWord?.dataVersion ?? "")));
      if (byReference) return byReference;
    }
    const definition = safeText(sense?.definitions?.[0]).trim().toLocaleLowerCase("vi").replace(/\s+/g, " ");
    return items.find((item) => {
      const savedMeaning = (mode === "en-en" ? item.meaning_en : mode === "en-vi" ? item.meaning_vi : item.meaning_vi)
        .trim().toLocaleLowerCase("vi").replace(/\s+/g, " ");
      if (mode === "vi-en") return savedMeaning === queryTerm.trim().toLocaleLowerCase("vi").replace(/\s+/g, " ");
      return savedMeaning === definition;
    }) ?? null;
  }

  function renderDetails(parent, sense) {
    if (sense.baseForm) addDetail(parent, "Base word", sense.baseForm);
    if (sense.formNote) addDetail(parent, "Word form", sense.formNote);
    if (sense.partOfSpeech) addDetail(parent, "Part of speech", sense.partOfSpeech);
    if (sense.ipa) addDetail(parent, "IPA", sense.ipa);
    for (const [label, key] of [["Definitions", "definitions"], ["Examples", "examples"], ["Collocations", "collocations"], ["Synonyms", "synonyms"], ["Antonyms", "antonyms"]]) {
      const values = sense[key];
      if (Array.isArray(values) && values.length) addList(parent, label, values);
    }
    if (!parent.childElementCount) { const p = document.createElement("p"); p.textContent = "No details available yet."; parent.append(p); }
  }

  function addDetail(parent, label, value) { const group = document.createElement("div"); const title = document.createElement("h3"); title.textContent = label; const text = document.createElement("p"); text.textContent = safeText(value); group.append(title, text); parent.append(group); }
  function addList(parent, label, values) { const group = document.createElement("div"); const title = document.createElement("h3"); title.textContent = label; const list = document.createElement("ul"); for (const value of values) { const item = document.createElement("li"); item.textContent = safeText(value); list.append(item); } group.append(title, list); parent.append(group); }
  function makeButton(text, className, action, disabled = false) { const button = document.createElement("button"); button.type = "button"; button.className = className; button.textContent = text; button.disabled = disabled; button.addEventListener("click", (event) => { event.stopPropagation(); action(); }); return button; }

  async function requestEnrichment(active, mode, sense) {
    if (active.enriching || active !== state.activeWord) return;
    const fields = getMissing(sense).map((field) => ({ definition: "definitions", IPA: "ipa", examples: "examples", synonyms: "synonyms", antonyms: "antonyms", collocations: "collocations" })[field]);
    if (!fields.length && mode === "vi-en" && !sense?.sourceTerm) fields.push("definitions");
    if (!fields.length) {
      active.enrichmentStatus = "All fields are complete. No AI request is needed.";
      renderResult(active.lookup, active.saved ?? { state: "unknown", items: [] });
      return;
    }
    cancelClose();
    active.enriching = true;
    active.enrichmentError = false;
    active.enrichmentStatus = "AI is working… You only need to click once.";
    renderResult(active.lookup, active.saved ?? { state: "unknown", items: [] });
    try {
      const result = await send("enrich", { term: active.term, mode, context: active.capture.context, fields, current: sense ?? {} });
      if (active !== state.activeWord || !state.popup) return;
      if (!result.ok) throw new Error(result.error || "AI enrichment failed");
      if (result.data?.mode !== mode || result.data?.definitionLanguage !== (mode === "en-vi" ? "vi" : "en")) throw new Error("The AI response does not match this dictionary mode. Reload the extension and try again.");
      const additions = result.data?.fields ?? {};
      const enrichedSense = { definitions: [], examples: [], synonyms: [], antonyms: [], collocations: [], ...sense };
      enrichedSense.glossLanguage = result.data.definitionLanguage;
      if (additions.definitions?.length && enrichedSense.formStatus === "unresolved") enrichedSense.formStatus = "resolved";
      if (!enrichedSense.sourceTerm && typeof additions.sourceTerm === "string" && additions.sourceTerm.trim()) enrichedSense.sourceTerm = additions.sourceTerm.trim();
      for (const [field, value] of Object.entries(additions)) {
        if (field === "sourceTerm") continue;
        const populated = field === "ipa" ? Boolean(enrichedSense.ipa?.trim()) : Boolean(enrichedSense[field]?.length);
        if (!populated && (typeof value === "string" || Array.isArray(value))) enrichedSense[field] = value;
      }
      const added = Object.keys(additions).filter((field) => typeof additions[field] === "string" ? additions[field].trim() : additions[field]?.length);
      if (added.length) active.savedLocally = false;
      enrichedSense.aiFields = [...new Set([...(enrichedSense.aiFields ?? []), ...added.filter((field) => field !== "sourceTerm")])];
      active.selectedSense = enrichedSense;
      const senses = [...(active.lookup?.result?.senses ?? [])];
      const selectedIndex = sense ? senses.indexOf(sense) : -1;
      if (selectedIndex >= 0) senses[selectedIndex] = enrichedSense;
      else senses.push(enrichedSense);
      active.lookup = { ...active.lookup, result: { ...(active.lookup?.result ?? {}), senses } };
      active.enrichmentStatus = added.length ? result.data.cacheHit ? "Previous AI result reused. Click Save to add it to your library." : "Preview updated. Click Save to add it to your library." : "AI could not find reliable information for the missing fields.";
    } catch (error) {
      active.enrichmentError = true;
      active.enrichmentStatus = error instanceof Error ? error.message : "AI enrichment failed. Please try again.";
    } finally {
      active.enriching = false;
      if (active === state.activeWord && state.popup) renderResult(active.lookup, active.saved ?? { state: "unknown", items: [] });
    }
  }

  async function saveWord(active, mode, sense, status, footer) {
    const canonicalTerm = mode === "vi-en" ? sense?.sourceTerm : active.term;
    if (!canonicalTerm) { status.textContent = "An English headword is required to create a flashcard."; status.dataset.kind = "error"; return; }
    const saveButton = footer.querySelector(".pbx-primary");
    saveButton.disabled = true;
    active.saving = true;
    cancelClose();
    const controls = [...state.popup.querySelectorAll(".pbx-btn,.pbx-sense")].filter((control) => control !== saveButton).map((control) => [control, control.disabled]);
    for (const [control] of controls) control.disabled = true;
    status.textContent = "Saving locally…";
    try {
      const result = await send("save-capture", { capture: {
        operationId: crypto.randomUUID(), existingItemId: active.confirmedItemId ?? undefined, term: canonicalTerm, queryTerm: active.queryTerm, phrase: canonicalTerm.trim().split(/\s+/).length > 1,
        mode, selectedSense: sense ? { ...sense, dataVersion: sense.dataVersion ?? active.dataVersion } : null, context: active.capture.context, pageUrl: active.capture.pageUrl ?? location.href,
        pageTitle: active.capture.pageTitle ?? document.title, videoTime: active.capture.videoTime ?? null
      } });
      if (!result.ok) throw new Error(result.error || "Could not save this word.");
      active.savedLocally = true;
      status.textContent = "Saved locally · waiting to sync";
      saveButton.textContent = "Saved";
      saveButton.dataset.saved = "true";
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : "Could not save this word. Please try again.";
      status.dataset.kind = "error";
      saveButton.disabled = false;
    } finally {
      active.saving = false;
      for (const [control, disabled] of controls) control.disabled = disabled;
    }
  }

  function showError(message) {
    const status = state.popup?.querySelector(".pbx-status");
    if (status) { status.textContent = message; status.dataset.kind = "error"; }
  }
  function cancelClose() {
    clearTimeout(state.closeTimer);
    state.closeTimer = 0;
  }
  function scheduleClose() {
    const active = state.activeWord;
    if (!active || active.loading || active.enriching || active.saving || active.expanded || active.meaningPickerOpen) return;
    if (state.pointerVersion <= active.openedPointerVersion || pointerOverLookup(state.pointer)) return;
    // Do not restart this timer on every move: a continuous move away should close promptly.
    if (state.closeTimer) return;
    state.closeTimer = setTimeout(() => {
      state.closeTimer = 0;
      if (active === state.activeWord && !active.loading && !active.enriching && !active.saving && !active.expanded && !active.meaningPickerOpen && !pointerOverLookup(state.pointer)) closePopup();
    }, 300);
  }

  function pointerOverLookup(point) {
    if (!point || !state.popup || !state.activeWord) return false;
    const inside = (rect, margin) => point.clientX >= rect.left - margin && point.clientX <= rect.right + margin && point.clientY >= rect.top - margin && point.clientY <= rect.bottom + margin;
    if (inside(state.popup.getBoundingClientRect(), 12)) return true;
    const anchor = state.activeWord.anchor;
    return anchor?.isConnected ? [...anchor.getClientRects()].some((rect) => inside(rect, 4)) : inside(state.activeWord.rect, 4);
  }
  function closePopup() {
    cancelClose();
    state.sequence += 1;
    state.activeWord?.anchor?.classList.remove("pbx-active");
    state.popup?.remove(); state.popup = null; state.activeWord = null;
    document.removeEventListener("keydown", onEscape, true);
    document.removeEventListener("pointerdown", onOutside, true);
    const video = videoContext.video;
    if (video && videoContext.pausedByUs && video.paused && Math.abs(video.currentTime - videoContext.pausedAt) < 0.75 && video.isConnected) void video.play().catch(() => {
      if (!video.isConnected || !host.isConnected) return;
      const resume = makeButton("Resume video", "pbx-action", () => { void video.play().then(() => resume.remove()).catch(() => { resume.textContent = "Use the player to resume"; }); });
      resume.style.cssText = "left:16px;bottom:16px"; shadow.append(resume);
    });
    videoContext.video = null; videoContext.pausedByUs = false;
  }
  function onEscape(event) { if (event.key === "Escape") { event.preventDefault(); closePopup(); } }
  function onOutside(event) {
    if (event.composedPath().includes(host) || (isYouTube && captionWordAt(event))) return;
    closePopup();
  }

  function setAppearance(value) {
    const scheme = ["light", "dark"].includes(value) ? value : "light dark";
    host.style.setProperty("color-scheme", scheme, "important");
  }

  void send("get-config").then((response) => {
    state.config = response.data ?? {};
    setAppearance(state.config.appearance);
    if (state.config.youtubeEnabled === false) restoreCaptions();
    const appOrigin = state.config.appOrigin ?? "http://localhost:3000";
    if (appOrigin && new URL(appOrigin).origin === location.origin) {
      state.isApp = true;
      host.remove();
      // This bridge exposes only public dictionary data to the configured Phrasebook origin.
      // Auth tokens, personal meanings and queue operations are never exposed to page messages.
      let bridgeBusy = false;
      window.addEventListener("message", async (event) => {
        const input = event.data;
        if (event.source !== window || event.origin !== location.origin || input?.channel !== "phrasebook-dictionary-v1" || input.type !== "lookup") return;
        if (typeof input.id !== "string" || input.id.length > 80 || typeof input.term !== "string" || input.term.length > 120 || !["en-en", "en-vi", "vi-en"].includes(input.mode) || bridgeBusy) return;
        bridgeBusy = true;
        try {
          const response = await send("lookup-dictionary", { term: input.term, mode: input.mode });
          window.postMessage({ channel: "phrasebook-dictionary-v1", type: "result", id: input.id, response }, location.origin);
        } finally { bridgeBusy = false; }
      });
      return;
    }
    const target = mountPoint();
    if (target !== host.parentElement) target.append(host);
  }).catch(() => {});

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.appearance) setAppearance(changes.appearance.newValue);
    if (area === "local" && changes.youtubeEnabled) {
      state.config.youtubeEnabled = changes.youtubeEnabled.newValue !== false;
      if (!state.config.youtubeEnabled) { closePopup(); restoreCaptions(); }
      else if (isYouTube) activateCaptions();
    }
    if (area === "local" && changes.lastSyncAt && state.isApp) window.postMessage({ channel: "phrasebook-dictionary-v1", type: "synced" }, location.origin);
    if (area === "local" && changes.mode) {
      state.config.mode = changes.mode.newValue ?? "en-vi";
      closePopup();
      shadow.querySelector(".pbx-action")?.remove();
    }
  });
  function restoreCaptions() {
    setHoverWord(null);
    for (const segment of document.querySelectorAll(".ytp-caption-segment:has(.pbx-word)")) segment.replaceChildren(document.createTextNode(segment.textContent));
  }
})();
