PY ?= python3

.PHONY: demo status replay verify test bypass

bypass:      ## 21 bypass attempts, with the board and with its protection removed; checks evidence/
	$(PY) demo/bypass_suite.py --check

demo:        ## replay the whole story in a throwaway copy; exits non-zero on any surprise
	$(PY) demo/scenario.py

status:
	$(PY) board/cli.py status

replay:
	$(PY) board/cli.py replay

verify:
	$(PY) board/cli.py verify

test:        ## run the revived program's ported test suite on Python 3.12 and 3.13
	$(PY) demo/run_suite.py .venv312 .venv313
