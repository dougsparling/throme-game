#!/usr/bin/env python3
"""Serve the game for local play and development, with caching turned off.

The plain `python3 -m http.server` sends no cache headers, so browsers
guess how long to keep each file. After a change they can run a mix of new
and old modules, which breaks in confusing ways. This server tells the
browser never to cache anything, so a plain reload always loads the
current code.

    python3 tools/serve.py                      # http://127.0.0.1:8765/
    python3 tools/serve.py 9000                 # another port
    python3 tools/serve.py 8765 192.168.1.10    # on that address, for a phone on the same network

Standard library only. Serves the folder above this one.
"""

import functools
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    # Never answer "not modified": always send the file.
    def send_head(self):
        for header in ("If-Modified-Since", "If-None-Match"):
            if header in self.headers:
                del self.headers[header]
        return super().send_head()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    host = sys.argv[2] if len(sys.argv) > 2 else "127.0.0.1"
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    with http.server.ThreadingHTTPServer((host, port), handler) as server:
        print(f"serving {ROOT} at http://{host}:{port}/ (no caching)")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
