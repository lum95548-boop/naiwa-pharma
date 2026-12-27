import http.server
import os
import socketserver
import webbrowser

PORT = 8767
WWW_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "www")


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WWW_DIR, **kwargs)


if __name__ == "__main__":
    with socketserver.TCPServer(("127.0.0.1", PORT), Handler) as httpd:
        url = f"http://127.0.0.1:{PORT}"
        print(f"奶蛙药理本地预览已启动：{url}")
        webbrowser.open(url)
        httpd.serve_forever()
