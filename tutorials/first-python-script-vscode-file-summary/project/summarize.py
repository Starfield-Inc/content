from collections import Counter
from pathlib import Path
import re

FILE_NAME = "data/notes.txt"


def summarize(text):
    lines = text.splitlines()
    words = re.findall(r"[a-z']+", text.lower())
    common = Counter(words).most_common(3)
    return {
        "lines": len(lines),
        "words": len(words),
        "characters": len(text),
        "top_words": common,
    }


def main():
    path = Path(FILE_NAME)
    text = path.read_text(encoding="utf-8")
    result = summarize(text)

    print(f"File: {path}")
    print(f"Lines: {result['lines']}")
    print(f"Words: {result['words']}")
    print(f"Characters: {result['characters']}")
    print("Most common words:")
    for word, count in result["top_words"]:
        print(f"  {word}: {count}")


if __name__ == "__main__":
    main()
