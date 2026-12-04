# demo/

Scripts that show the board working and try to break it. Run them from the repository root.

| Script | What it does | Shortcut |
|---|---|---|
| `scenario.py` | Copies the project to a temporary folder and plays the whole story there: rules published, edits refused, clearances issued, edits allowed, a tampered entry caught. Exits non-zero if any step behaves unexpectedly | `make demo` |
| `bypass_suite.py` | Tries 21 ways to get around the board, each with the board on and with its protection removed, and compares the results with `evidence/bypass-suite.json` | `make bypass` |
| `run_suite.py` | Runs the revived program's 23 original tests under Python 3.12 and 3.13, inside a pseudo-terminal because one test needs it | `make test` |
| `audit.py` | Checks the repository against the Kiroween rules: licence, `.kiro` folder, no secrets in any commit, the logbook replays | `python3 demo/audit.py` |
