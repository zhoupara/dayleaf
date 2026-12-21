"""Build one dated, static bilingual lesson. Run from the repository root."""
import asyncio
import json
import math
from datetime import date
import re
import tempfile
from pathlib import Path

import edge_tts
import miniaudio

INDEX = Path("library.json")
VOICES = {
    "aria": "en-US-AriaNeural",
    "christopher": "en-US-ChristopherNeural",
    "oliver": "en-GB-OliverNeural",
    "hollie": "en-GB-HollieNeural",
}


def read_catalog():
    return json.loads(INDEX.read_text())


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def prepare(data):
    lines = data["lines"]
    if not 8 <= len(lines) <= 20:
        raise ValueError("Expected 8–20 sentences")
    sentences = []
    for en, zh in lines:
        en = en.strip()
        if not re.search("[A-Za-z]", en) or re.search("[\u4e00-\u9fff]", en):
            raise ValueError("Invalid English")
        if not re.search("[\u4e00-\u9fff]", zh):
            raise ValueError("Missing translation")
        sentences.append({"en": en, "zh": zh.strip()})
    if not 90 <= sum(len(s["en"].split()) for s in sentences) <= 300:
        raise ValueError("Unexpected length")

    words = []
    occupied = set()
    for phrase, meaning, note in data["words"]:
        phrase = phrase.strip()
        if not phrase or not re.search("[\u4e00-\u9fff]", meaning) or not note.strip():
            continue
        for index, sentence in enumerate(sentences):
            match = re.search(r"(?<!\w)" + re.escape(phrase) + r"(?!\w)", sentence["en"], re.I)
            if not match:
                continue
            cells = {(index, n) for n in range(*match.span())}
            if not occupied.intersection(cells):
                words.append(dict(phrase=match.group(), meaning=meaning, note=note, index=index))
                occupied.update(cells)
            break
    structures = [dict(index=i, name=name, note=note) for i, name, note in data["patterns"]
                  if isinstance(i, int) and 0 <= i < len(lines) and name and note]
    if len(words) < 4 or not structures:
        raise ValueError("Insufficient matching notes")
    return dict(sentences=sentences, expressions=words, structures=structures)


async def narrate(sentences, target, voice):
    text = "\n".join(s["en"] for s in sentences)
    talk = edge_tts.Communicate(text, VOICES[voice], rate="-7%", boundary="SentenceBoundary")
    offsets = []
    with target.open("wb") as stream:
        async for part in talk.stream():
            if part["type"] == "audio":
                stream.write(part["data"])
            elif part["type"] == "SentenceBoundary":
                offsets.append(round(part["offset"] / 1e7, 3))
    if len(offsets) != len(sentences):
        raise ValueError("Voice boundary mismatch")
    return offsets


async def render_track(sentences, recording, voice):
    for attempt in range(3):
        try:
            offsets = await asyncio.wait_for(narrate(sentences, recording, voice), timeout=65)
            break
        except (TimeoutError, OSError, edge_tts.exceptions.EdgeTTSException, ValueError):
            if attempt == 2:
                raise
            await asyncio.sleep(3 * (attempt + 1))
    samples = miniaudio.decode_file(str(recording), nchannels=1, sample_rate=24000).samples
    duration = round(len(samples) / 24000, 3)
    if not 20 < duration < 210 or offsets[-1] >= duration or offsets != sorted(set(offsets)):
        raise ValueError("Invalid recording")
    step = len(samples) // 240
    peaks = [math.sqrt(max(map(abs, samples[i:i+step]))) for i in range(0, len(samples), step)]
    peak = max(peaks)
    return dict(starts=offsets, duration=duration, waveform=[round(10 + 90 * x / peak) for x in peaks])


async def record_lesson(day, lesson, *, keep_original=False):
    # Keep Aria in the original format so existing readers and saved times still work.
    sentences = lesson["sentences"]
    tracks = lesson.setdefault("voices", {})
    with tempfile.TemporaryDirectory(dir="lessons") as temp:
        for voice in VOICES:
            if (voice == "aria" and keep_original) or voice in tracks:
                continue
            name = day + ("" if voice == "aria" else "-" + voice) + ".mp3"
            track = await render_track(sentences, Path(temp) / name, voice)
            if voice == "aria":
                for sentence, start in zip(sentences, track.pop("starts")):
                    sentence["start"] = start
                lesson.update(track)
            else:
                tracks[voice] = track
        for file in Path(temp).glob("*.mp3"):
            file.replace(Path("lessons") / file.name)
    write_json(Path("lessons") / (day + ".json"), lesson)


def publish(day, data):
    if date.fromisoformat(day).isoformat() != day or data["cover"] not in {"train", "books", "coast", "walk"}:
        raise ValueError("Invalid date or cover")
    catalog = read_catalog()
    title = data["title"].strip()
    if not title or any(item["title"].casefold() == title.casefold() or item["id"] == day for item in catalog):
        raise ValueError("Duplicate date or title")
    source = data.get("source")
    if source and not re.match(r"^https://[a-zA-Z0-9.-]+/", source):
        raise ValueError("Expected an HTTPS source")
    lesson = prepare(data)
    sentences = lesson["sentences"]
    asyncio.run(record_lesson(day, lesson))
    catalog.append(dict(id=day, title=title, cover=data["cover"], topic=data.get("topic", "英语故事"), source=source,
                        words=sum(len(s["en"].split()) for s in sentences)))
    write_json(INDEX, sorted(catalog, key=lambda item: item["id"]))



if __name__ == "__main__":
    import sys
    publish(sys.argv[1], json.loads(Path(sys.argv[2]).read_text()))
