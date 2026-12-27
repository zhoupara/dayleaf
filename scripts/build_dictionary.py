"""Build the static English–Chinese lookup from ECDICT's ecdict.csv.

Source: https://github.com/skywind3000/ECDICT/tree/39cfb9672c0906b63569e0453c2e6abfb9ab182a
Run from the project root with the downloaded CSV path. Keep its MIT license
in dictionary/LICENSE.txt. Each file contains a small alphabetical range.
"""
import csv
import json
import re
import sys
from pathlib import Path

OUTPUT = Path("dictionary")
WORD = re.compile("[a-z]+(?:[-'][a-z]+)*")
COMMON = {
    "a": "art. 一（个），某一（个）",
    "an": "art. 一（个），用于元音音素前",
    "the": "art. 定冠词，特指说话双方知道的人或事物",
    "hello": "interj. 你好，喂",
    "hi": "interj. 嗨，你好",
    "be": "v. 是，在，存在\naux. 用于构成进行时或被动语态",
    "apple": "n. 苹果",
    "cats": "n. 猫（cat 的复数）",
    "dogs": "n. 狗（dog 的复数）",
    "well-being": "n. 健康，幸福，福祉",
    "james": "n. 詹姆斯（人名）",
    "can": "aux. 能，会，可以\nn. 罐头，金属罐",
    "run": "v. 跑，运转，经营，行驶，流动\nn. 跑步，一段行程",
    "take": "v. 拿，带走，乘坐，接受，花费（时间）",
    "go": "v. 去，走，离开，前往，运行",
    "four-minute": "adj. 四分钟的",
}


def definition(raw):
    lines = [part.strip() for part in raw.replace(r"\r", "").split(r"\n")]
    ordinary = [line for line in lines if line and not line.startswith("[")]
    return "\n".join(ordinary or lines).replace(", ", "，").strip()


def entries(source):
    definitions = {}
    bases = {}
    with source.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            original = row["word"]
            word = original.lower()
            if not WORD.fullmatch(word):
                continue
            if not (row["phonetic"] or row["tag"] or row["exchange"]
                    or int(row["bnc"] or 0) or int(row["frq"] or 0)):
                continue
            if original != word and word in definitions:
                continue
            meaning = definition(row["translation"])
            if re.search("[一-鿿]", meaning):
                definitions[word] = meaning
            for form in row["exchange"].split("/"):
                kind, _, other = form.partition(":")
                if not WORD.fullmatch(other) or word == other:
                    continue
                if kind == "0":
                    bases[word] = other
                elif kind in ("p", "d", "i", "3", "s", "r", "t"):
                    bases.setdefault(other, word)
    definitions.update(COMMON)
    bases.pop("james", None)
    for word in ("am", "is", "are", "was", "were", "been", "being"):
        bases[word] = "be"
    for word in sorted(definitions.keys() | bases.keys()):
        base = bases.get(word)
        meaning = definitions.get(word, "")
        if base in definitions:
            yield word, [meaning, base, definitions[base]]
        elif meaning:
            yield word, [meaning]


def build(source):
    OUTPUT.mkdir(exist_ok=True)
    starts = []
    batch = {}
    size = 0

    def write_batch():
        path = OUTPUT / f"{len(starts)}.json"
        starts.append(next(iter(batch)))
        contents = json.dumps(batch, ensure_ascii=False, separators=(",\n", ":"))
        path.write_text(contents + "\n", encoding="utf-8")

    for word, record in entries(source):
        batch[word] = record
        size += len(word) + len(json.dumps(record, ensure_ascii=False).encode("utf-8")) + 5
        if size >= 144_000:
            write_batch()
            batch.clear()
            size = 0
    if batch:
        write_batch()
    (OUTPUT / "index.json").write_text(json.dumps(starts) + "\n", encoding="utf-8")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
