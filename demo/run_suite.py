#!/usr/bin/env python3
"""Run revived/'s test suite under one or more Python environments.

    python3 demo/run_suite.py .venv312 .venv313
    python3 demo/run_suite.py .venv312 -- -v -k stay_connected     # extra unittest arguments

logcat-color's own stay-connected test starts adb only when stdin is a terminal, so each
run gets a pseudo-terminal on stdin. Without one the test sees 5 adb calls instead of 6.
That requirement is in the original code, not in the revival.

A watchdog stops a hung run after WATCHDOG seconds and prints where every thread was."""
import os
import pty
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WATCHDOG = int(os.environ.get("SUITE_WATCHDOG", "60"))

BOOT = (
    "import faulthandler, fcntl, struct, sys, termios, unittest; "
    "fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack('HHHH', 24, 80, 0, 0)); "  # a fresh pty is 0 columns wide
    "faulthandler.dump_traceback_later(%d, exit=True); "
    "unittest.main(module=None, argv=['unittest', 'discover', '-s', 'test', '-p', '*_test.py'] + sys.argv[1:])"
)


def run(venv, extra):
    py = os.path.join(ROOT, venv, "bin", "python")
    if not os.path.exists(py):
        print("%s: no such environment (create it and install colorama)" % venv)
        return 127
    os.chdir(os.path.join(ROOT, "revived"))
    argv = [py, "-W", "ignore::ResourceWarning", "-c", BOOT % WATCHDOG] + extra
    print("== %s" % venv, flush=True)
    status = pty.spawn(argv)
    return os.waitstatus_to_exitcode(status)


def main():
    args = sys.argv[1:]
    extra = []
    if "--" in args:
        i = args.index("--")
        args, extra = args[:i], args[i + 1:]
    venvs = args or [".venv312", ".venv313"]
    codes = [run(v, extra) for v in venvs]
    print("\nsuite result: %s" % ", ".join("%s=%s" % (v, "PASS" if c == 0 else "FAIL(%d)" % c) for v, c in zip(venvs, codes)))
    sys.exit(0 if all(c == 0 for c in codes) else 1)


if __name__ == "__main__":
    main()
