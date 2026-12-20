#!/usr/bin/env python3
"""Serve the app on your local network so a tablet or phone can load it.

  python3 tools/serve.py          (port 8000)

Then on the device (same Wi-Fi) open http://<this-computer-ip>:8000 in the browser.
Note: on iOS 11.3+ offline mode needs HTTPS, so for the final install use a
static HTTPS host (see README). Plain http here is fine for trying things out,
and for iOS 9/10 iPads, whose AppCache offline mode also works over http.
"""
import http.server
import os
import socket
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map, **{
        ".appcache": "text/cache-manifest",
        ".webmanifest": "application/manifest+json",
        ".js": "application/javascript",
    })

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print("Open http://%s:%d on the device (Ctrl+C to stop)" % (lan_ip(), port))
    http.server.ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
