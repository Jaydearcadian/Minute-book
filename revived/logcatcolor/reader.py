"""
logcat-color

Copyright 2012, Marshall Culpepper
Licensed under the Apache License, Version 2.0

Logcat I/O stream readers and helpers
"""
import errno
import fcntl
from logcatcolor.format import Format, detect_format
from logcatcolor.layout import Layout
import os
import selectors
import sys
import traceback

# asyncore and asynchat were removed in Python 3.12. What logcat-color used them for
# is small: non-blocking reads from a file descriptor, one callback per complete line,
# and a loop that runs until every reader has reached end of input. This is that,
# on top of the selectors module.
_readers = []

def _make_selector():
    # poll and select accept regular files (for --input FILE); epoll refuses them.
    for name in ("PollSelector", "SelectSelector"):
        cls = getattr(selectors, name, None)
        if cls is not None:
            return cls()
    raise RuntimeError("no usable selector available")

def loop():
    """Run until every registered reader has reached end of input."""
    sel = _make_selector()
    registered = set()
    try:
        while _readers:
            for reader in list(_readers):
                if reader not in registered:
                    sel.register(reader.fd, selectors.EVENT_READ, reader)
                    registered.add(reader)

            for key, _ in sel.select():
                key.data.handle_read()

            for reader in list(registered):
                if reader.closed:
                    sel.unregister(reader.fd)
                    registered.discard(reader)
                    _readers.remove(reader)
    finally:
        sel.close()

class FileLineReader(object):
    LINE_TERMINATOR = b"\n"
    READ_SIZE = 65536

    def __init__(self, fd):
        self.closed = False
        self.log_buffer = b""

        self.set_file(fd)
        _readers.append(self)

    def set_file(self, fd):
        try:
            # fd may be a file object
            fd = fd.fileno()
        except AttributeError:
            pass

        self.fd = fd
        flags = fcntl.fcntl(fd, fcntl.F_GETFL, 0)
        flags = flags | os.O_NONBLOCK
        fcntl.fcntl(fd, fcntl.F_SETFL, flags)

    def handle_read(self):
        try:
            data = os.read(self.fd, self.READ_SIZE)
        except OSError as e:
            if e.errno in (errno.EAGAIN, errno.EWOULDBLOCK):
                return
            self.handle_close()
            return

        if not data:
            self.handle_close()
            return

        # as with asynchat, a partial last line with no terminator is not delivered
        lines = (self.log_buffer + data).split(self.LINE_TERMINATOR)
        self.log_buffer = lines.pop()
        for line in lines:
            self.found_terminator(line)

    def handle_close(self):
        self.closed = True
        self.on_close()

    def on_close(self):
        pass

    def found_terminator(self, raw):
        line = raw.decode("utf-8", "replace")
        try:
            self.process_line(line)
        except:
            traceback.print_exc()
            sys.exit(1)

    def process_line(self, line):
        pass

class LogcatReader(FileLineReader):
    DETECT_COUNT = 3

    def __init__(self, file, config, profile=None, format=None, layout=None,
                 writer=None, width=80):
        self.detect_lines = []
        self.config = config
        self.profile = profile
        self.width = width
        self.writer = writer or sys.stdout

        self.format = None
        if format is not None:
            FormatType = Format.TYPES[format]
            self.format = FormatType()

        self.layout = None
        if layout is not None:
            LayoutType = Layout.TYPES[layout]
            self.layout = LayoutType(config, profile, width)

        FileLineReader.__init__(self, file)

    def on_close(self):
        # Clear the "detect" lines if we weren't able to detect a format
        if len(self.detect_lines) > 0 and not self.format:
            self.format = Format.TYPES["brief"]()
            if not self.layout:
                self.layout = Layout.TYPES["brief"](self.config, self.profile,
                    self.width)

            for line in self.detect_lines:
                self.layout_line(line)

            self.detect_lines = []

    def detect_format(self, line):
        if len(self.detect_lines) < self.DETECT_COUNT:
            self.detect_lines.append(line)
            return False

        format_name = detect_format(self.detect_lines) or "brief"
        self.format = Format.TYPES[format_name]()
        if not self.layout:
            self.layout = Layout.TYPES[format_name](self.config, self.profile,
                self.width)

        for line in self.detect_lines:
            self.layout_line(line)

        self.detect_lines = []
        return True

    def process_line(self, line):
        line = line.strip()
        if not self.format:
            if not self.detect_format(line):
                return

        self.layout_line(line)

    def layout_line(self, line):
        if Format.MARKER_REGEX.match(line):
            result = self.layout.layout_marker(line)
            if result:
                self.writer.write(result)
            return

        try:
            if not self.format.match(line) or not self.format.include(self.profile):
                return

            result = self.layout.layout_data(self.format.data)
            if not result:
                return

            self.writer.write(result + "\n")
        finally:
            self.format.data.clear()
