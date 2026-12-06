import json, urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer

TOKEN = 'al_mocktoken0123456789abcdef'
STATE = {'revoked': False}

USER = {
    "id": 42,
    "username": "seal",
    "name": "🐾Seal",
    "display_name": "🐾Seal",
    "email": "seal@example.com",
    "email_verified": True,
    "avatar": "",
    "created_at": "2026-01-02T03:04:05.000Z",
}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _json(self, code, obj, extra=None):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)

        if u.path == '/_revoke':
            STATE['revoked'] = True
            return self._json(200, {"ok": True})
        if u.path == '/_restore':
            STATE['revoked'] = False
            return self._json(200, {"ok": True})

        if u.path == '/oauth/authorize':
            cid = (q.get('client_id') or [''])[0]
            ru = (q.get('redirect_uri') or [''])[0]
            st = (q.get('state') or [''])[0]
            if not cid or not ru:
                return self._json(400, {"error": "invalid_request"})
            sep = '&' if '?' in ru else '?'
            target = f"{ru}{sep}code=CODE_abc123&state={urllib.parse.quote(st)}"
            self.send_response(302)
            self.send_header('Location', target)
            self.end_headers()
            return

        if u.path == '/oauth/userinfo':
            auth = self.headers.get('Authorization') or ''
            if STATE['revoked'] or auth != 'Bearer ' + TOKEN:
                return self._json(401, {"error": "invalid_token",
                                        "error_description": "访问令牌无效或已过期"})
            return self._json(200, USER, {'Cache-Control': 'no-store'})

        return self._json(404, {"error": "not_found"})

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        n = int(self.headers.get('Content-Length') or 0)
        raw = self.rfile.read(n).decode() if n else ''
        ct = self.headers.get('Content-Type') or ''
        if 'json' in ct:
            try:
                form = json.loads(raw or '{}')
            except Exception:
                form = {}
        else:
            form = {k: v[0] for k, v in urllib.parse.parse_qs(raw).items()}

        if u.path == '/oauth/token':
            open('/tmp/al-php-test/mock_seen.txt', 'w').write(json.dumps(form, ensure_ascii=False))
            if form.get('client_secret') != 'sk_testsecret':
                return self._json(401, {"error": "invalid_client",
                                        "error_description": "client_id 或 client_secret 不正确"})
            if form.get('code') != 'CODE_abc123':
                return self._json(400, {"error": "invalid_grant",
                                        "error_description": "授权码无效"})
            STATE['revoked'] = False
            return self._json(200, {
                "access_token": TOKEN,
                "token_type": "Bearer",
                "expires_in": 2592000,
                "scope": "profile email user",
            })

        if u.path == '/oauth/revoke':
            STATE['revoked'] = True
            return self._json(200, {"ok": True})

        return self._json(404, {"error": "not_found"})

if __name__ == '__main__':
    HTTPServer(('127.0.0.1', 8900), H).serve_forever()