#!/usr/bin/env python3
"""Serve the game to this computer and to phones on the same Wi-Fi.  Usage: python3 serve.py [port]"""
import functools, http.server, os, socket, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8420

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webmanifest': 'application/manifest+json'}
    def send_head(self):
        if any(p.startswith('.') for p in self.path.split('?')[0].split('/') if p):  # never expose .git etc.
            self.send_error(404); return None
        return super().send_head()
    def list_directory(self, path):
        self.send_error(404); return None
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')  # phones always get the newest version
        super().end_headers()
    def log_message(self, *a): pass

def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: s.connect(('192.0.2.1', 9)); return s.getsockname()[0]   # no packet is sent
    except OSError: return '127.0.0.1'
    finally: s.close()

if __name__ == '__main__':
    print(f'\n  EPOCHS is running\n    this computer : http://localhost:{PORT}\n    phone (Wi-Fi) : http://{lan_ip()}:{PORT}\n  Ctrl+C to stop\n', flush=True)
    http.server.ThreadingHTTPServer(('0.0.0.0', PORT), functools.partial(Handler, directory=ROOT)).serve_forever()
