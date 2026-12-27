const $ = id => document.getElementById(id);
const audio = $("audio");
const seek = $("seek");
const canvas = document.querySelector("canvas");
const root = document.documentElement;
const paths = {
  search: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6",
  chevron: "M6 9l6 6 6-6",
  bookmark: "M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1Z",
  moon: "M21 13a9 9 0 1 1-10-10 7.6 7.6 0 0 0 10 10Z",
  sun: "M12 7a5 5 0 1 0 .01 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  book: "M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14",
  clock: "M12 2a10 10 0 1 0 .01 0M12 6v6l4 2",
  play: "M7 4.5v15L19 12Z",
  pause: "M6.5 5h3v14h-3ZM14.5 5h3v14h-3Z",
  next: "M5 5.5v13L16 12ZM19 5v14",
  prev: "M19 5.5v13L8 12ZM5 5v14",
  repeat: "M16 2l3 3-3 3M19 5H7a5 5 0 0 0-5 5v2m6 10-3-3 3-3m-3 3h12a5 5 0 0 0 5-5v-2",
  close: "M6 6l12 12M6 18 18 6"
};
function icon(name, solid = false) {
  const fill = solid || ["play", "pause", "prev", "next"].includes(name);
  return `<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
document.querySelectorAll("[data-icon]").forEach(node => node.outerHTML = icon(node.dataset.icon));

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem("dayleaf." + key)) ?? fallback; }
  catch { return fallback; }
}
function persist(key, value) {
  try { localStorage.setItem("dayleaf." + key, JSON.stringify(value)); }
  catch { showNotice("浏览器存储不可用，设置仅在本次打开时有效。"); }
}
let noticeTimer;
function showNotice(message) {
  clearTimeout(noticeTimer);
  $("notice").textContent = message;
  $("notice").hidden = false;
  noticeTimer = setTimeout(() => $("notice").hidden = true, 2500);
}
const dayInChina = () => new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit"
}).format(new Date());
const progress = id => load("progress." + id, {});
const formatTime = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const saved = load("bookmarks", {});
let bilingual = load("bilingual", false);
let fontIndex = load("font", 0);
let current = 0;
let looping = false;
let selectedWord;
let wasRead = false;
const sentenceNodes = [];
let catalog = [];
let editions = [];
let active;
let sentences = [], waveform = [], expressions = [], structures = [];
let visit;
let session = 0;
let restoring = false;
let recentOnly = false;
let changedDay = dayInChina();
history.scrollRestoration = "manual";

function capture() {
  if (!active || restoring) return;
  visit.y = window.scrollY;
  visit.notes = !$("notes").hidden;
  visit.time = Number(seek.value);
  visit.voice = voice;
  visit.at = Date.now();
  persist("progress." + active.id, visit);
  persist("last", active.id);
}
let saveTimer;
function saveSoon() {
  if (!active || restoring || saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    capture();
  }, 400);
}
window.addEventListener("scroll", saveSoon, {passive: true});
window.addEventListener("pagehide", capture);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) capture();
  else refreshDate();
});

async function json(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Missing lesson");
  return response.json();
}
async function getCatalog() {
  const day = dayInChina();
  if (!editions.some(item => item.id === day)) {
    editions = await json("library.json?date=" + day);
  }
  catalog = editions.filter(item => item.id <= day).reverse();
}
function today() { return catalog[0]; }
function coverClass(item) { return "cover " + item.cover; }
function dateLabel(item) {
  return item.original ? "创刊篇" : item.id.slice(5).replace("-", " 月 ") + " 日";
}
function renderLibrary() {
  const rows = $("articles");
  rows.replaceChildren();
  $("all").setAttribute("aria-pressed", !recentOnly);
  $("recent").setAttribute("aria-pressed", recentOnly);
  let list = catalog.map(item => ({item, state: progress(item.id)}));
  if (recentOnly) list = list.filter(x => x.state.at).sort((a,b) => b.state.at - a.state.at);
  if (!list.length) rows.textContent = "打开一篇文章后，就能在这里找到它。";
  for (const {item, state} of list) {
    const row = document.createElement("a");
    row.href = "#read/" + item.id;
    row.className = "story";
    row.innerHTML = '<div></div><div><small></small><b lang="en"></b><span></span></div>';
    row.firstChild.className = coverClass(item);
    row.querySelector("small").textContent = (item.original ? dateLabel(item) : item.id) + " · " + item.words + " 词";
    row.querySelector("b").textContent = item.title;
    const status = state.done ? "已学完" : state.at ? "继续学习" : "未读";
    row.querySelector("span").textContent = status + (state.time ? " · " + formatTime(state.time) : "");
    rows.append(row);
  }
}
$("all").onclick = () => { recentOnly = false; renderLibrary(); };
$("recent").onclick = () => { recentOnly = true; renderLibrary(); };
function updateDone() {
  $("complete").textContent = visit.done ? "已学完 · 撤销" : "标记为已学完";
  $("complete").setAttribute("aria-pressed", !!visit.done);
}
$("complete").onclick = () => {
  visit.done = !visit.done;
  updateDone();
  capture();
};
function showHint(item, text) {
  $("resume").textContent = text + " · " + item.title;
  $("resume").href = "#read/" + item.id;
  $("resume").hidden = false;
}
async function refreshDate() {
  if (document.hidden || changedDay === dayInChina()) return;
  try {
    await getCatalog();
    if (today().id === dayInChina()) changedDay = dayInChina();
    if (active && active.id !== today().id) {
      showHint(today(), "今日新篇");
      $("todayLink").textContent = "今日 ·";
    }
    if (!$("library").hidden) renderLibrary();
  } catch { /* Retry on the next visible minute. */ }
}
setInterval(refreshDate, 60000);

const voices = {
  christopher: {name: "Christopher", label: "美式男声"},
  aria: {name: "Aria", label: "美式女声"},
  oliver: {name: "Oliver", label: "英式男声"},
  hollie: {name: "Hollie", label: "英式女声"}
};
const sample = $("sample");
const picker = $("voices");
const playbackControls = document.querySelectorAll(".player button:not(#voice), #seek");
let tracks;
let voice;
let resumeAfterPicker = false;
let request;
let previewButton;

function showTrack(key, time) {
  voice = key;
  const track = tracks[key];
  waveform = track.waveform;
  sentences.forEach((s, i) => s.start = track.starts[i]);
  seek.max = track.duration;
  seek.value = time;
  $("duration").textContent = formatTime(track.duration);
  $("elapsed").textContent = formatTime(time);
  current = Math.max(0, track.starts.findLastIndex(start => start <= time));
  wasRead = time > 0;
  $("voiceLabel").textContent = voices[key].label;
  $("narrator").textContent = "AI " + voices[key].label + " · " + voices[key].name;
  drawWave();
}

function positionFor(key) {
  const previous = tracks[visit.voice || "aria"];
  if (!visit.time || !previous) return 0;
  if (tracks[key] === previous) return visit.time;
  const index = previous.starts.findLastIndex(start => start <= visit.time);
  return tracks[key].starts[index] || 0;
}

async function loadRecording(key, resume = false) {
  request?.abort();
  const controller = new AbortController();
  request = controller;
  const track = tracks[key];
  const time = positionFor(key);
  playbackControls.forEach(button => button.disabled = true);
  $("voiceLabel").textContent = "载入中";
  try {
    const response = await fetch(track.path, {signal: controller.signal});
    if (!response.ok) throw new Error("Recording unavailable");
    const blob = await response.blob();
    if (controller.signal.aborted) return;
    if (!blob.size) throw new Error("Empty recording");
    if (audio.src.startsWith("blob:")) URL.revokeObjectURL(audio.src);
    audio.src = URL.createObjectURL(blob);
    showTrack(key, time);
    audio.playbackRate = load("speed", 1);
    $("speed").setAttribute("aria-label", "播放速度 " + audio.playbackRate + " 倍");
    $("speed").textContent = audio.playbackRate === 1 ? "1.0×" : audio.playbackRate + "×";
    if (time) audio.currentTime = time;
    updateHighlight(false);
    capture();
    if (resume) startAudio();
  } catch (error) {
    if (controller.signal.aborted) return;
    if (!audio.src && key !== "aria") {
      showNotice("此声音暂时无法加载，已改用美式女声。");
      return loadRecording("aria", resume);
    }
    $("voiceLabel").textContent = voices[voice].label;
    showNotice("音频加载失败，请点声音名称重试。");
  } finally {
    if (request === controller) {
      playbackControls.forEach(button => button.disabled = !audio.src);
      request = null;
    }
  }
}

function stopSample() {
  sample.pause();
  if (previewButton) {
    previewButton.innerHTML = icon("play") + "试听";
    previewButton.setAttribute("aria-pressed", "false");
  }
  previewButton = null;
}
sample.onended = stopSample;
function preview(key, button) {
  const playing = previewButton === button;
  stopSample();
  if (playing) return;
  previewButton = button;
  button.innerHTML = icon("pause") + "停止";
  button.setAttribute("aria-pressed", "true");
  sample.src = "samples/" + key + ".mp3";
  sample.play().catch(error => {
    if (error.name === "AbortError" || previewButton !== button) return;
    stopSample();
    $("voiceMessage").textContent = "试听加载失败，请重新试听。";
  });
}

function chooseVoice(key) {
  const resume = resumeAfterPicker;
  resumeAfterPicker = false;
  stopSample();
  picker.close();
  persist("voice", key);
  if (voice === key && audio.src && !request) {
    if (resume) startAudio();
    return;
  }
  loadRecording(key, resume);
}

$("voice").onclick = () => {
  resumeAfterPicker = !audio.paused;
  audio.pause();
  syncTime();
  capture();
  $("voiceOptions").replaceChildren();
  $("voiceMessage").textContent = "点试听比较同一句英文，点声音名称切换。";
  for (const [key, option] of Object.entries(voices)) {
    const row = document.createElement("div");
    row.className = "voiceRow";
    const select = document.createElement("button");
    select.className = "voiceChoice";
    select.dataset.voice = key;
    select.setAttribute("aria-pressed", key === voice);
    select.disabled = !tracks[key];
    select.innerHTML = '<span class="radio"></span>' + option.label + '<small lang="en">' + option.name + '</small>';
    select.onclick = () => chooseVoice(key);
    const listen = document.createElement("button");
    listen.className = "preview";
    listen.innerHTML = icon("play") + "试听";
    listen.setAttribute("aria-label", "试听" + option.label + " " + option.name);
    listen.setAttribute("aria-pressed", "false");
    listen.onclick = () => preview(key, listen);
    row.append(select, listen);
    $("voiceOptions").append(row);
  }
  picker.showModal();
};
$("voiceClose").onclick = () => picker.close();
picker.onclose = () => {
  stopSample();
  if (resumeAfterPicker && active) startAudio();
  resumeAfterPicker = false;
};

async function openArticle(item, route, last) {
  $("status").textContent = "正在打开 " + item.title + "…";
  $("status").hidden = false;
  const lesson = await json("lessons/" + item.id + ".json?v=4");
  if (route !== session) return;
  $("status").hidden = true;
  active = item;
  visit = progress(item.id);
  restoring = true;
  ({sentences, expressions, structures} = lesson);
  tracks = {
    aria: {
      path: item.original ? "reading.mp3" : "lessons/" + item.id + ".mp3",
      starts: sentences.map(s => s.start),
      duration: lesson.duration,
      waveform: lesson.waveform
    }
  };
  for (const [key, track] of Object.entries(lesson.voices || {})) {
    tracks[key] = {...track, path: "lessons/" + item.id + "-" + key + ".mp3"};
  }
  const preferred = load("voice", "christopher");
  const initialVoice = tracks[preferred] ? preferred : "aria";
  showTrack(initialVoice, positionFor(initialVoice));
  for (const word of expressions) {
    word.key = item.id + "|" + word.phrase;
    word.example = sentences[word.index].en;
    word.article = item.id;
  }
  expressions.sort((a,b) => a.index - b.index ||
    a.example.indexOf(a.phrase) - b.example.indexOf(b.phrase));
  $("headline").textContent = item.title;
  $("topic").textContent = item.topic;
  $("count").textContent = item.words + " 词";
  $("date").textContent = dateLabel(item);
  $("cover").className = coverClass(item);
  $("cover").setAttribute("aria-label", item.title);
  $("resume").hidden = true;
  if (item.id !== today().id) showHint(today(), "今日精读");
  else if (last && last.id !== item.id && !progress(last.id).done) showHint(last, "继续上次");
  if (item.original) $("source").innerHTML = originalSource;
  else if (item.source?.startsWith("https://")) {
    const link = document.createElement("a");
    link.href = item.source;
    link.rel = "noopener";
    link.target = "_blank";
    link.textContent = new URL(item.source).hostname;
    $("source").replaceChildren("根据 ", link, " 改写");
  } else $("source").textContent = "Dayleaf · AI 英语故事";
  $("today").hidden = false;
  renderPassage();
  renderLists();
  showTab(!visit.notes);
  updateDone();
  drawWave();
  loadRecording(initialVoice);
  window.scrollTo(0, visit.y || 0);
  restoring = false;
  capture();
}
const originalSource = $("source").innerHTML;
function leaveArticle() {
  capture();
  clearTimeout(saveTimer);
  saveTimer = null;
  active = null;
  request?.abort();
  request = null;
  resumeAfterPicker = false;
  if (picker.open) picker.close();
  if ($("dictionary").open) $("dictionary").close();
  audio.pause();
  if (audio.src.startsWith("blob:")) URL.revokeObjectURL(audio.src);
  audio.removeAttribute("src");
  audio.load();
  looping = false;
  $("repeat").setAttribute("aria-pressed", false);
  updatePlayButton();
}
async function navigate() {
  const route = ++session;
  leaveArticle();
  $("todayLink").textContent = "今日";
  const hash = location.hash;
  const lastId = load("last", "");
  const last = catalog.find(item => item.id === lastId);
  const requested = catalog.find(item => hash === "#read/" + item.id);
  const item = requested || (!hash && last && !progress(last.id).done ? last : today());
  const view = hash === "#saved" ? "saved" : hash === "#library" ? "library" : "today";
  for (const name of ["saved", "library", "today"]) {
    $(name).hidden = true;
    $(name + "Link").removeAttribute("aria-current");
  }
  $(view === "today" && item !== today() ? "libraryLink" : view + "Link").setAttribute("aria-current", "page");
  window.scrollTo(0, 0);
  $("status").hidden = true;
  $("notice").hidden = true;
  if (view === "today") {
    try {
      await openArticle(item, route, last);
    } catch {
      if (route === session) showError();
    }
  } else {
    $(view).hidden = false;
    if (view === "library") renderLibrary();
    else renderSaved();
  }
}
function showError() {
  $("status").hidden = false;
  $("status").innerHTML = '暂时无法载入文章。<button class="back">重新加载</button>';
  $("status").querySelector("button").onclick = () => location.reload();
}
async function init() {
  await getCatalog();
  const oldWords = load("words", []);
  if (oldWords.length && !load("migrated", false)) {
    const original = catalog.find(item => item.original);
    const lesson = await json("lessons/" + original.id + ".json");
    for (const word of lesson.expressions) {
      if (!oldWords.includes(word.phrase)) continue;
      const key = original.id + "|" + word.phrase;
      saved[key] = {...word, key, article: original.id, example: lesson.sentences[word.index].en};
    }
    persist("bookmarks", saved);
    persist("migrated", true);
  }
  window.addEventListener("hashchange", navigate);
  $("todayLink").onclick = document.querySelector(".brand").onclick = event => {
    if (location.hash === "#daily") {
      event.preventDefault();
      if (active !== today()) navigate();
      else window.scrollTo(0, 0);
    }
  };
  await navigate();
}

function renderPassage() {
  $("passage").replaceChildren();
  sentenceNodes.length = 0;
  let paragraph = document.createElement("p");
  sentences.forEach(({en}, index) => {
    const sentence = document.createElement("span");
    sentence.className = "sentence";
    sentence.tabIndex = 0;
    sentence.title = "点击听这句话";
    sentence.onclick = () => playSentence(index);
    sentence.onkeydown = event => {
      if (event.target === sentence && ["Enter", " "].includes(event.key)) {
        event.preventDefault();
        playSentence(index);
      }
    };
    let offset = 0;
    expressions.forEach(word => {
      if (word.index !== index) return;
      const start = en.indexOf(word.phrase);
      sentence.append(en.slice(offset, start));
      const button = document.createElement("button");
      button.className = "word";
      button.textContent = word.phrase;
      button.onclick = event => {
        event.stopPropagation();
        openDefinition(word);
      };
      sentence.append(button);
      offset = start + word.phrase.length;
    });
    sentence.append(en.slice(offset));
    sentenceNodes.push(sentence);
    paragraph.append(sentence, " ");
    if (bilingual) {
      const translation = document.createElement("span");
      translation.lang = "zh-CN";
      translation.className = "translation";
      translation.textContent = sentences[index].zh;
      paragraph.append(translation);
    }
    if (bilingual || (index + 1) % 3 === 0 || index === sentences.length - 1) {
      $("passage").append(paragraph);
      paragraph = document.createElement("p");
    }
  });
  $("bilingual").setAttribute("aria-checked", bilingual);
  updateHighlight(false);
}
function updateSaveButton(button, word, withLabel) {
  const marked = !!saved[word.key];
  button.innerHTML = icon("bookmark", marked);
  button.setAttribute("aria-pressed", marked);
  button.title = marked ? "移出生词本" : "加入生词本";
  button.setAttribute("aria-label", button.title + " " + word.phrase);
  if (withLabel) button.append(button.title);
}
function openDefinition(word) {
  audio.pause();
  selectedWord = word;
  $("term").textContent = word.term || word.phrase;
  $("meaning").textContent = word.meaning;
  $("explanation").textContent = word.note;
  updateSaveButton($("save"), word, true);
  $("definition").showModal();
}
function toggleWord(word) {
  if (saved[word.key]) delete saved[word.key];
  else saved[word.key] = word;
  persist("bookmarks", saved);
  renderLists();
}

const dictionary = $("dictionary");
const query = $("query");
let ranges;
let lookupVersion = 0;
let resultWord;

// The index lists the first headword in each alphabetically sorted file.
async function findEntry(term) {
  if (!ranges) ranges = await json("dictionary/index.json");
  const file = ranges.findLastIndex(first => first <= term);
  if (file < 0) return null;
  const entries = await json("dictionary/" + file + ".json");
  return Object.hasOwn(entries, term) ? entries[term] : null;
}

function normalizeTerm(text) {
  return text.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/^\p{P}+|\p{P}+$/gu, "");
}

function wordsIn(text) {
  return text.toLowerCase().replace(/’/g, "'").match(/[a-z]+(?:[-'][a-z]+)*/g) || [];
}

function suggestWords() {
  const top = document.querySelector(".sticky").getBoundingClientRect().bottom;
  const visible = sentenceNodes.filter(node => {
    const rect = node.getBoundingClientRect();
    return rect.bottom > top && rect.top < innerHeight;
  });
  const text = visible.length ? visible.map(node => node.textContent).join(" ") : sentences[current].en;
  const words = [...new Set(wordsIn(text))].filter(term => term.length > 3).slice(0, 8);
  $("wordList").replaceChildren();
  for (const term of words) {
    const button = document.createElement("button");
    button.textContent = term;
    button.onclick = () => {
      query.value = term;
      searchWord();
    };
    $("wordList").append(button);
  }
  $("suggestions").hidden = !words.length;
}

function lookupMessage(message) {
  $("result").hidden = true;
  $("lookupStatus").hidden = !message;
  $("lookupStatus").textContent = message;
  $("suggestions").hidden = !!message || !$("wordList").childElementCount;
}

async function searchWord() {
  const version = ++lookupVersion;
  const term = normalizeTerm(query.value);
  if (!/^[a-z]+(?:[-'][a-z]+)*$/.test(term)) {
    lookupMessage("请输入一个英文单词，例如 ocean。");
    query.focus();
    return;
  }
  query.value = term;
  query.blur();
  lookupMessage("正在查词…");
  const annotated = expressions.find(word => word.phrase.toLowerCase() === term);
  const sentence = sentences.find(s => wordsIn(s.en).includes(term));
  let entry;
  try {
    entry = await findEntry(term);
  } catch {
    if (version !== lookupVersion) return;
    if (!annotated) return lookupMessage("词典暂时无法加载，请检查网络后重新查询。");
  }
  if (version !== lookupVersion) return;
  if (!entry && !annotated) return lookupMessage("没有找到这个词，请检查拼写或试试原形。");

  const [meaning, base, baseMeaning] = entry || [];
  const definitions = [];
  if (annotated) definitions.push("文中义 · " + annotated.meaning);
  if (meaning) definitions.push(meaning);
  if (base) definitions.push("原形 " + base + "\n" + baseMeaning);
  const gloss = definitions.join("\n\n");
  resultWord = annotated || {
    key: "dictionary|" + term,
    phrase: term,
    meaning: gloss,
    example: sentence?.en || "",
    note: sentence?.zh || "",
    article: sentence ? active.id : null
  };
  $("lookupStatus").hidden = true;
  $("headword").textContent = term;
  $("gloss").textContent = gloss;
  $("context").hidden = !sentence;
  $("context").textContent = sentence?.en || "";
  updateSaveButton($("saveResult"), resultWord, true);
  $("result").hidden = false;
}

function selectedTerm() {
  const selection = window.getSelection();
  if (!selection || !$("today").contains(selection.anchorNode)) return "";
  const term = normalizeTerm(selection.toString());
  return /^[a-z]+(?:[-'][a-z]+)*$/.test(term) ? term : "";
}
// Capture a native text selection before tapping the button clears it.
let selectionBeforeTap = "";
$("lookup").onpointerdown = () => selectionBeforeTap = selectedTerm();
$("lookup").onclick = () => {
  audio.pause();
  query.value = selectionBeforeTap || selectedTerm();
  selectionBeforeTap = "";
  suggestWords();
  lookupMessage("");
  dictionary.showModal();
  if (query.value) searchWord();
};
$("lookupForm").onsubmit = event => {
  event.preventDefault();
  searchWord();
};
query.oninput = () => {
  lookupVersion++;
  lookupMessage("");
};
$("saveResult").onclick = () => {
  toggleWord(resultWord);
  updateSaveButton($("saveResult"), resultWord, true);
};
$("lookupClose").onclick = () => dictionary.close();
dictionary.onclose = () => lookupVersion++;

$("save").onclick = () => {
  toggleWord(selectedWord);
  updateSaveButton($("save"), selectedWord, true);
};
$("close").onclick = () => $("definition").close();
dictionary.onclick = picker.onclick = $("definition").onclick = e => {
  if (e.target !== e.currentTarget) return;
  const rect = e.target.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
    e.target.close();
  }
};

function renderEntry(target, word) {
  const entry = document.createElement("div");
  entry.className = "entry";
  entry.innerHTML = '<button></button><b lang="en"></b><span></span><p class="example" lang="en"></p><p></p>';
  entry.querySelector("b").textContent = word.term || word.phrase;
  entry.querySelector("span").textContent = word.meaning;
  entry.querySelector(".example").textContent = word.example;
  entry.lastChild.textContent = word.note;
  const button = entry.querySelector("button");
  updateSaveButton(button, word, false);
  button.onclick = () => toggleWord(word);
  if (target === "collection" && word.article) {
    const link = document.createElement("a");
    link.href = "#read/" + word.article;
    link.textContent = catalog.find(item => item.id === word.article)?.title || "原文";
    entry.append(link);
  }
  $(target).append(entry);
}
function renderSaved() {
  $("collection").replaceChildren();
  for (const word of Object.values(saved).reverse()) renderEntry("collection", word);
  if (!Object.keys(saved).length) {
    $("collection").innerHTML = '<div class="empty">点击原文中的绿色词语，就能把它加入生词本。<br><a class="back" href="#daily">回到今日精读</a></div>';
  }
}
function renderLists() {
  if (!active) return renderSaved();
  $("notes").innerHTML = "<h3>重点词汇与短语</h3>";
  expressions.forEach(word => renderEntry("notes", word));
  $("notes").insertAdjacentHTML("beforeend", "<h3>句型解析</h3>");
  for (const item of structures) {
    const entry = document.createElement("div");
    entry.className = "entry";
    entry.innerHTML = '<b lang="en"></b><p class="example" lang="en"></p><p></p>';
    entry.firstChild.textContent = item.name;
    entry.querySelector(".example").textContent = sentences[item.index].en;
    entry.lastChild.textContent = item.note;
    $("notes").append(entry);
  }
}
function showTab(reading) {
  $("passage").hidden = !reading;
  $("notes").hidden = reading;
  $("read").setAttribute("aria-pressed", reading);
  $("learn").setAttribute("aria-pressed", !reading);
  $("bilingual").hidden = !reading;
  $("font").hidden = !reading;
  capture();
}
$("read").onclick = () => showTab(true);
$("learn").onclick = () => showTab(false);
$("bilingual").onclick = () => {
  bilingual = !bilingual;
  persist("bilingual", bilingual);
  renderPassage();
};
function applyFont() {
  root.style.setProperty("--size", ["", "1.55rem", "1.1rem"][fontIndex]);
}
$("font").onclick = () => {
  fontIndex = (fontIndex + 1) % 3;
  applyFont();
  persist("font", fontIndex);
};
function setTheme(dark) {
  root.classList.toggle("dark", dark);
  $("theme").innerHTML = icon(dark ? "sun" : "moon");
  $("theme").title = dark ? "切换日间模式" : "切换夜间模式";
  $("theme").setAttribute("aria-label", $("theme").title);
  document.querySelector('meta[name="theme-color"]').content = dark ? "#17211e" : "#fcfbf7";
  drawWave();
}
$("theme").onclick = () => {
  const dark = !root.classList.contains("dark");
  setTheme(dark);
  persist("dark", dark);
};
function drawWave() {
  const width = canvas.clientWidth;
  if (!width || !waveform.length) return;
  const height = canvas.clientHeight;
  const scale = window.devicePixelRatio || 1;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  const style = getComputedStyle(root);
  const colors = ["--wave", "--accent"].map(key => style.getPropertyValue(key).trim());
  const columns = Math.max(1, Math.floor(width / 4.5));
  const progress = seek.value / seek.max;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  for (let i = 0; i < columns; i++) {
    const x = (i + .5) * width / columns;
    const level = waveform[Math.floor(i * waveform.length / columns)] / 100;
    const amplitude = level * (height - 5) / 2;
    ctx.strokeStyle = colors[i / columns <= progress ? 1 : 0];
    ctx.beginPath();
    ctx.moveTo(x, height / 2 - amplitude);
    ctx.lineTo(x, height / 2 + amplitude);
    ctx.stroke();
  }
}
function updateHighlight(follow) {
  sentenceNodes.forEach((node, index) => node.classList.toggle("current", wasRead && index === current));
  if (!follow || $("passage").hidden) return;
  const node = sentenceNodes[current];
  const rect = node.getBoundingClientRect();
  const visibleBottom = $("lookup").getBoundingClientRect().top;
  if (rect.top < document.querySelector(".sticky").getBoundingClientRect().bottom || rect.bottom > visibleBottom) {
    node.scrollIntoView({block: "center", behavior: "smooth"});
  }
}
function syncTime() {
  if (!active || !audio.readyState || !audio.src) return;
  saveSoon();
  const time = audio.currentTime;
  seek.value = time;
  $("elapsed").textContent = formatTime(time);
  const next = Math.max(0, sentences.findLastIndex(s => s.start <= time));
  if (next !== current) {
    current = next;
    updateHighlight(!audio.paused);
  }
  drawWave();
}
function startAudio() {
  wasRead = true;
  audio.play().catch(error => {
    if (error.name !== "AbortError") showNotice("暂时无法播放，请检查网络后重新播放。");
  });
}
function playSentence(index) {
  if ($("play").disabled) return showNotice("正在载入音频…");
  current = index;
  audio.currentTime = sentences[index].start;
  startAudio();
  updateHighlight(true);
}
function updatePlayButton() {
  const paused = audio.paused;
  $("play").innerHTML = icon(paused ? "play" : "pause");
  $("play").title = paused ? "播放" : "暂停";
  $("play").setAttribute("aria-label", $("play").title);
}
let loopFrame;
function checkLoop() {
  if (audio.paused || !looping) return;
  if (audio.currentTime >= sentences[current + 1]?.start) {
    audio.currentTime = sentences[current].start;
  }
  loopFrame = requestAnimationFrame(checkLoop);
}
audio.onplay = () => {
  updatePlayButton();
  updateHighlight(true);
  cancelAnimationFrame(loopFrame);
  checkLoop();
};
audio.onpause = () => { updatePlayButton(); if (audio.readyState) capture(); };
audio.ontimeupdate = () => {
  if (looping && !audio.paused && audio.currentTime >= sentences[current + 1]?.start) {
    audio.currentTime = sentences[current].start;
  }
  syncTime();
};
audio.onended = () => {
  if (looping) playSentence(current);
  else {
    wasRead = false;
    audio.currentTime = 0;
    syncTime();
    capture();
    updateHighlight(false);
  }
};
seek.oninput = () => {
  wasRead = true;
  audio.currentTime = Number(seek.value);
  syncTime();
  updateHighlight(false);
};
$("play").onclick = () => audio.paused ? startAudio() : audio.pause();
$("prev").onclick = () => playSentence(Math.max(0, current - 1));
$("next").onclick = () => playSentence((current + 1) % sentences.length);
$("speed").onclick = () => {
  const speeds = [1, 1.25, 1.5, .75, .9];
  const rate = speeds[(speeds.indexOf(audio.playbackRate) + 1) % speeds.length];
  audio.playbackRate = rate;
  persist("speed", rate);
  $("speed").textContent = rate === 1 ? "1.0×" : rate + "×";
  $("speed").setAttribute("aria-label", "播放速度 " + rate + " 倍");
};
$("repeat").onclick = () => {
  looping = !looping;
  cancelAnimationFrame(loopFrame);
  checkLoop();
  $("repeat").setAttribute("aria-pressed", looping);
  showNotice(looping ? "单句循环已开启" : "已恢复连续播放");
};
applyFont();
setTheme(load("dark", false));
new ResizeObserver(drawWave).observe(canvas);
init().catch(showError);
