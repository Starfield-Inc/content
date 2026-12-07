---
title: Your First Chart in Jupyter: A Virtual Environment, a CSV, and One Notebook
slug: first-csv-chart-in-jupyter
description: Make a Python virtual environment with uv, start JupyterLab, load a CSV file in a notebook, and plot it. Then run the same notebook from the command line.
---

# Your First Chart in Jupyter

A Jupyter notebook lets you write Python in small blocks called cells. You run one cell, see the result under it, and go on to the next. This tutorial shows you how to set that up on your own computer and make a chart from a CSV file.

You will do four things:

1. Create a Python virtual environment with uv.
2. Install JupyterLab and the packages the notebook needs.
3. Open a notebook, load `sales.csv`, and plot it.
4. Run the same notebook from the terminal, with no browser.

You do not need an account, an API key, or a paid service.

## What you need

- A terminal. On macOS, open Terminal. The commands below use zsh or bash.
- uv. Run `uv --version` to check. If it is missing, follow the install steps in the uv documentation at https://docs.astral.sh/uv/.
- A web browser.

The steps were tested with uv 0.12.5 and two Python versions: 3.14.6 and 3.12.14. uv can find a Python for you. You do not need to install Python separately.

## Step 1: Make a project folder

Make a folder for this tutorial and move into it.

```bash
mkdir jupyter-chart-demo
cd jupyter-chart-demo
```

Put three files in this folder: `requirements.txt`, `sales.csv`, and `sales_chart.ipynb`. The project folder that goes with this tutorial has all three. You can also type the notebook yourself, as Step 5 shows.

The CSV file has one row per month for 2026. Its contents are:

```csv
month,units_sold,revenue_usd
2026-01,120,2400
2026-02,135,2835
2026-03,150,3150
2026-04,142,2982
2026-05,168,3696
2026-06,175,3937
2026-07,190,4370
2026-08,184,4232
2026-09,201,4824
2026-10,210,5145
2026-11,226,5650
2026-12,240,6240
```

A CSV file is plain text. Each line is a row. Commas separate the columns, and the first line holds the column names.

## Step 2: Create a virtual environment

A virtual environment is a folder that holds the packages for one project. Packages you install there do not touch other projects on your computer.

Create one called `.venv` with uv:

```bash
uv venv
```

Turn it on:

```bash
source .venv/bin/activate
```

Your prompt now starts with `(.venv)`. That means the environment is active. Every `uv pip` command below installs into this environment.

To turn it off later, run `deactivate`.

## Step 3: Install JupyterLab and the packages

The `requirements.txt` file lists the exact versions that passed the tests for this tutorial. It includes lines like these:

```text
jupyterlab==4.6.6
nbconvert==7.17.2
ipykernel==7.4.0
pandas==3.1.2
matplotlib==3.11.2
```

The full file also lists every package those need. Install all of it:

```bash
uv pip install -r requirements.txt
```

On a fresh machine this can take a few minutes, because uv downloads the packages first.

JupyterLab is the browser interface for notebooks. `ipykernel` lets Jupyter run Python code. `pandas` reads the CSV. `matplotlib` draws the chart. `nbconvert` runs notebooks from the terminal.

Check the version:

```bash
jupyter lab --version
```

It should print `4.6.6`.

## Step 4: Start JupyterLab

Start the server from the project folder:

```bash
jupyter lab
```

The terminal prints a line that starts with `http://127.0.0.1:8888/lab?token=`. Copy the full line, including the `?token=` part, and paste it into your browser. The token is a random string that keeps other programs on your computer from reading your notebooks. Keep it to yourself.

Keep this terminal open. JupyterLab stops when you close it or press Ctrl+C.

## Step 5: Write the notebook

In JupyterLab, use the File menu, choose New, and then Notebook. Pick the Python 3 kernel.

Rename the notebook `sales_chart.ipynb` if you want to match this tutorial. Then add the cells below, one at a time. To add a code cell, press B for a cell below, or use the + button. Choose Code or Markdown in the toolbar.

If you copied `sales_chart.ipynb` from the project folder, skip the typing. Open it from the file list on the left and read the cells there.

Start with a Markdown cell for the title:

```markdown
# Monthly revenue from a CSV file
```

Then add a code cell that imports the libraries and prints their versions:

```python
import sys
import pandas as pd
import matplotlib.pyplot as plt

print("Python:", sys.version.split()[0])
print("pandas:", pd.__version__)
print("matplotlib:", plt.matplotlib.__version__)
```

Read the CSV into a table, called a DataFrame:

```python
sales = pd.read_csv("sales.csv")
sales.head()
```

When the last line of a cell is a name, Jupyter shows that value under the cell. Here it shows the first five rows.

Check the totals:

```python
print("Rows:", len(sales))
print("Total revenue (USD):", sales["revenue_usd"].sum())
sales.describe()
```

Draw the chart and save it as a PNG file:

```python
fig, ax = plt.subplots(figsize=(9, 4.5))
ax.plot(sales["month"], sales["revenue_usd"], marker="o", color="#1f6f8b")
ax.set_title("Monthly revenue, 2026")
ax.set_xlabel("Month")
ax.set_ylabel("Revenue (USD)")
ax.tick_params(axis="x", rotation=45)
ax.grid(alpha=0.3)
fig.tight_layout()
fig.savefig("revenue_chart.png", dpi=120)
plt.show()
```

`savefig` writes the chart to `revenue_chart.png` in the project folder. `plt.show` displays it under the cell.

Run all cells. Use the Run menu and choose Run All Cells. Each cell shows a number in brackets when it finishes, such as `[4]`.

The output from the tested run looked like this. Your Python version may differ:

```text
Python: 3.14.6
pandas: 3.1.2
matplotlib: 3.11.2
Rows: 12
Total revenue (USD): 49461
```

Below the last cell you should see a line chart. Revenue rises from 2,400 in January to 6,240 in December. It dips in April and in August. The dips are real: April is 2,982 and August is 4,232, both lower than the month before.

![The executed notebook in JupyterLab, showing the table and chart](images/jupyterlab-executed-notebook-tall.png)

## Step 6: Run the notebook from the terminal

You can also run every cell without opening a browser. This is useful for checks, and for keeping a copy of the output.

Stop JupyterLab with Ctrl+C in its terminal. Then run:

```bash
jupyter nbconvert --to notebook --execute sales_chart.ipynb --output sales_chart.executed
```

nbconvert runs each cell in order and writes a new file, `sales_chart.executed.ipynb`. That file keeps the printed output and the chart inside it. Open it in JupyterLab to see the results.

## Troubleshooting

- **`jupyter: command not found`.** The environment is not active. Run `source .venv/bin/activate` in the project folder, then try again.
- **`FileNotFoundError: sales.csv`.** The notebook and the CSV must be in the same folder, and you must start JupyterLab from that folder.
- **The package install stops and does not move for a long time.** Press Ctrl+C and run the same command again. Packages that uv already downloaded come from its cache, so the second try is faster.
- **Port 8888 is busy.** Run `jupyter lab --port 8889` and use the new address it prints.

## What you learned

- A virtual environment keeps one project's packages separate from the rest of your computer.
- `requirements.txt` records exact versions, so you can rebuild the same setup later.
- A notebook runs cell by cell in JupyterLab, or all at once from the terminal with nbconvert.
- `pd.read_csv` loads a CSV file, and `matplotlib` draws the chart.
