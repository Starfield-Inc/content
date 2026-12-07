---
title: "Your First Python Script in VS Code: Read a File and Print a Summary"
slug: first-python-script-vscode-file-summary
description: Install Python and the VS Code Python extension, build a small script that summarizes a text file, run it, and step through it in the debugger. No paid API needed.
---

# Your First Python Script in VS Code: Read a File and Print a Summary

In this tutorial you will set up Python and Visual Studio Code, write a short script that reads a text file, run it, and step through it with the debugger. The script uses only the Python standard library, so you do not need an account, a key, or an internet connection after setup.

## What you need

- A computer running macOS, Windows, or Linux.
- Python 3 from [python.org](https://www.python.org/downloads/). Install the current stable release.
- [Visual Studio Code](https://code.visualstudio.com/).
- The Python extension for VS Code, published by Microsoft under the ID `ms-python.python`.

## Step 1: Check your Python install

Open a terminal and run:

```bash
python3 --version
```

On Windows, use `py -3 --version` instead. You should see `Python 3.` followed by a version number. This tutorial was tested with Python 3.14.6. Any recent Python 3 release should run the script.

If the command is not found, reinstall Python from python.org and check the box that adds Python to your PATH.

## Step 2: Install the VS Code Python extension

1. Open VS Code.
2. Open the Extensions view. Press `Ctrl+Shift+X` on Windows and Linux, or `Cmd+Shift+X` on macOS.
3. Search for `Python`. Choose the extension published by Microsoft, with the ID `ms-python.python`.
4. Select **Install**.

The extension adds Python language support, and the debugger comes with it.

## Step 3: Create a project folder

In a terminal, run these commands:

```bash
mkdir first-summary
cd first-summary
mkdir data
code .
```

VS Code opens the folder. Now create two files in it.

First, create `data/notes.txt`. Paste this text into it:

```text
Plan for the week
Ship the new file reader by Tuesday.
Check the bus schedule before the meeting.
Water the plants on Wednesday and Friday.
Read two chapters of the history book.
Call the dentist to move the appointment.
```

Second, create `summarize.py` in the top folder. Paste this code:

```python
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
```

Save both files. A few lines of this code are worth reading closely:

- `Path(FILE_NAME)` points at the file. The path is relative, so run the script from the project folder.
- `path.read_text(encoding="utf-8")` opens the file and returns its text as one string.
- `summarize` returns a dictionary, which is a set of named values.
- The `if __name__ == "__main__":` line means `main()` runs only when you run this file directly. It does not run when another file imports it.

## Step 4: Create a virtual environment and select it

A virtual environment keeps the packages for one project separate from the rest of your computer. This project has no packages to install, but it is a good habit to start with.

In the VS Code terminal (**Terminal > New Terminal**), run:

```bash
python3 -m venv .venv
```

Then tell VS Code to use it. Press `Cmd+Shift+P` (or `Ctrl+Shift+P`), type `Python: Select Interpreter`, and choose the interpreter inside `.venv`. VS Code shows the path in the status bar.

Check that the environment works:

```bash
.venv/bin/python --version
```

On Windows, the path is `.venv\Scripts\python.exe`.

## Step 5: Run the script

Open `summarize.py` in the editor. Select the **Run Python File** play button in the top right of the editor. The output appears in the terminal panel.

You can also run it from the terminal:

```bash
.venv/bin/python summarize.py
```

With the sample file, the output looks like this:

```text
File: data/notes.txt
Lines: 6
Words: 39
Characters: 221
Most common words:
  the: 8
  plan: 1
  for: 1
```

The words `plan` and `for` both appear once. When counts tie, `most_common` keeps the words in the order they first appear. Your counts should match this output if you use the same file.

To check the numbers yourself, run `wc -l -w -c data/notes.txt`. The line, word, and byte counts should match. Byte and character counts match here because the text is plain ASCII.

## Step 6: Step through the code in the debugger

The debugger lets you pause a program and look at its values line by line.

1. Click the gutter to the left of line 23, the line that reads `result = summarize(text)`. A red dot appears. This is a breakpoint. You can also put the cursor on the line and press `F9`.
2. Press `F5`. In the menu that opens, choose **Python File**.
3. The program stops on line 23. Look at the **Variables** panel. `text` holds the file contents, and `path` holds the file name.
4. Press `F10` to step over the line. The `result` variable now has a value. Expand it to see `words` and `top_words`.
5. To evaluate an expression, type it in the **Debug Console**, for example `result["words"]`.
6. Press `F5` to continue to the end, or `Shift+F5` to stop the debugger.

<!-- NOT RUN: the VS Code debugger steps above were not run on screen in the review session. See REVIEW-NOTE.md. -->

## Troubleshooting

- **Error: `FileNotFoundError: data/notes.txt`.** The terminal is not in the project folder. Run `cd first-summary` first, or run the script from the editor, which starts in the project folder.
- **VS Code shows a red underline under `import`.** The editor uses a different interpreter. Select the `.venv` interpreter again.
- **The debugger does not stop.** Check that the red dot sits on a line that runs. A blank line or a comment never stops the debugger.

## What to change next

- Replace `data/notes.txt` with your own text and run the script again.
- Change `most_common(3)` to show more or fewer words.
- Pass the file name in from the terminal with `sys.argv` once you are comfortable with the basics.

You now have a working Python project, an editor set up to run and debug it, and a script you wrote and can read line by line.
