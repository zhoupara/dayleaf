const $ = id => document.getElementById(id);
const audio = $("audio");
const seek = $("seek");
const canvas = document.querySelector("canvas");
const root = document.documentElement;
const paths = {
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
const saved = new Set(load("words", []));
let bilingual = load("bilingual", false);
let fontIndex = load("font", 0);
let current = 0;
let looping = false;
let selectedWord;
let wasRead = false;
const paragraphEnds = [2, 5, 9, 11, 14];
const sentenceNodes = [];
const wordMatches = expressions.map(word => sentences.findIndex(s => s.en.includes(word.phrase)));

// Some static servers ignore byte ranges. A local blob keeps sentence seeking available.
async function loadRecording() {
  const controls = document.querySelectorAll(".player button, #seek");
  controls.forEach(control => control.disabled = true);
  try {
    const response = await fetch("reading.mp3");
    if (!response.ok) throw new Error(response.statusText);
    audio.src = URL.createObjectURL(await response.blob());
  } catch {
    audio.src = "reading.mp3";
  }
  controls.forEach(control => control.disabled = false);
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
    expressions.forEach((word, i) => {
      if (wordMatches[i] !== index) return;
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
      translation.textContent = translations[index];
      paragraph.append(translation);
    }
    if (bilingual || paragraphEnds.includes(index)) {
      $("passage").append(paragraph);
      paragraph = document.createElement("p");
    }
  });
  $("bilingual").setAttribute("aria-checked", bilingual);
  updateHighlight(false);
}
function updateSaveButton(button, word, withLabel) {
  const marked = saved.has(word.phrase);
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
  if (saved.has(word.phrase)) saved.delete(word.phrase);
  else saved.add(word.phrase);
  persist("words", [...saved]);
  renderLists();
}
$("save").onclick = () => {
  toggleWord(selectedWord);
  updateSaveButton($("save"), selectedWord, true);
};
$("close").onclick = () => $("definition").close();
$("definition").onclick = e => {
  if (e.target !== $("definition")) return;
  const rect = e.target.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
    e.target.close();
  }
};

function renderLists() {
  $("notes").innerHTML = "<h3>重点词汇与短语</h3>";
  $("collection").replaceChildren();
  expressions.forEach((word, index) => {
    for (const target of ["notes", "collection"]) {
      if (target === "collection" && !saved.has(word.phrase)) continue;
      const entry = document.createElement("div");
      entry.className = "entry";
      entry.innerHTML = `<button></button><b lang="en">${word.term || word.phrase}</b> ${word.meaning}
        <p class="example" lang="en">${sentences[wordMatches[index]].en}</p><p>${word.note}</p>`;
      const button = entry.querySelector("button");
      updateSaveButton(button, word, false);
      button.onclick = () => toggleWord(word);
      $(target).append(entry);
    }
  });
  $("notes").insertAdjacentHTML("beforeend", "<h3>句型解析</h3>");
  for (const item of structures) {
    $("notes").insertAdjacentHTML("beforeend", `<div class="entry"><b lang="en">${item.name}</b>
      <p class="example" lang="en">${sentences[item.index].en}</p><p>${item.note}</p></div>`);
  }
  if (!saved.size) {
    $("collection").innerHTML = '<div class="empty">点击原文中的绿色词语，就能把它加入生词本。<br><a class="back" href="#today">回到今日精读</a></div>';
  }
}
function showTab(reading) {
  $("passage").hidden = !reading;
  $("notes").hidden = reading;
  $("read").setAttribute("aria-pressed", reading);
  $("learn").setAttribute("aria-pressed", !reading);
  $("bilingual").hidden = !reading;
  $("font").hidden = !reading;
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
function navigate() {
  const viewingSaved = location.hash === "#saved";
  if (viewingSaved) audio.pause();
  $("saved").hidden = !viewingSaved;
  $("today").hidden = viewingSaved;
  $(viewingSaved ? "savedLink" : "todayLink").setAttribute("aria-current", "page");
  $(viewingSaved ? "todayLink" : "savedLink").removeAttribute("aria-current");
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", navigate);

function drawWave() {
  const width = canvas.clientWidth;
  if (!width) return;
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
  if (rect.top < document.querySelector(".sticky").getBoundingClientRect().bottom || rect.bottom > innerHeight - 24) {
    node.scrollIntoView({block: "center", behavior: "smooth"});
  }
}
function syncTime() {
  const time = audio.currentTime;
  seek.value = time;
  $("elapsed").textContent = Math.floor(time / 60) + ":" + String(Math.floor(time % 60)).padStart(2, "0");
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
audio.onpause = updatePlayButton;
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
loadRecording();
renderPassage();
renderLists();
navigate();
setTheme(load("dark", false));
new ResizeObserver(drawWave).observe(canvas);
