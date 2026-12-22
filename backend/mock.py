# Lokale nabootsing van Supabase (auth + REST) bovenop Postgres met het echte schema.
# Alleen voor tests. Draait elke aanvraag als rol "authenticated" met de juiste gebruiker.
import json, uuid, re, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qsl
import psycopg2, psycopg2.extras

DSN = "host=/tmp port=5499 user=postgres dbname=postgres"
TOK = {}  # token -> user id
USERS = {}  # email -> (id, password)

def db():
    c = psycopg2.connect(DSN); c.autocommit = False; return c

OPS = {"eq": "=", "gt": ">", "gte": ">=", "lt": "<", "lte": "<=", "like": "like"}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS")
    def out(self, code, obj=None):
        b = b"" if obj is None else json.dumps(obj, default=str).encode()
        self.send_response(code); self.cors()
        if obj is not None: self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_OPTIONS(self): self.send_response(204); self.cors(); self.end_headers()
    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"null") if n else None
    def session(self, uid, email):
        t = "tok-" + uuid.uuid4().hex; TOK[t] = uid
        return {"access_token": t, "refresh_token": "r" + t, "expires_in": 3600, "user": {"id": uid, "email": email}}
    def uid(self):
        a = self.headers.get("Authorization", "")
        return TOK.get(a.replace("Bearer ", ""))
    def run(self, sql, args, uid, many=False):
        c = db(); cur = c.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
        try:
            cur.execute("set local role authenticated")
            cur.execute("select set_config('request.jwt.claim.sub', %s, true)", (uid or "",))
            hdr = {"x-device-id": self.headers.get("x-device-id", "")}
            cur.execute("select set_config('request.headers', %s, true)", (json.dumps(hdr),))
            cur.execute(sql, args)
            rows = cur.fetchall() if cur.description else None
            c.commit(); return rows
        except psycopg2.Error as e:
            c.rollback()
            code = e.pgcode or ""
            msg = (e.diag.message_primary if e.diag else str(e)) or str(e)
            raise PgErr(code, msg)
        finally: c.close()
    def handle_any(self, method):
        u = urlparse(self.path); q = parse_qsl(u.query, keep_blank_values=True); p = u.path
        try:
            if p.startswith("/auth/v1/"):
                b = self.body() or {}; what = p[9:]
                if what == "signup":
                    if b["email"] in USERS: return self.out(422, {"error_code": "user_already_exists"})
                    if len(b.get("password", "")) < 6: return self.out(422, {"error_code": "weak_password"})
                    i = str(uuid.uuid4()); USERS[b["email"]] = (i, b["password"])
                    c = db(); c.cursor().execute("insert into auth.users(id,email) values(%s,%s)", (i, b["email"])); c.commit(); c.close()
                    return self.out(200, self.session(i, b["email"]))
                if what == "token":
                    gt = dict(q).get("grant_type")
                    if gt == "password":
                        x = USERS.get(b.get("email"))
                        if not x or x[1] != b.get("password"): return self.out(400, {"error_code": "invalid_credentials"})
                        return self.out(200, self.session(x[0], b["email"]))
                    t = b.get("refresh_token", "")[1:]
                    if t in TOK:
                        em = [e for e, v in USERS.items() if v[0] == TOK[t]][0]; return self.out(200, self.session(TOK[t], em))
                    return self.out(400, {"error_code": "refresh_token_not_found"})
                if what in ("logout", "recover"): return self.out(204)
                return self.out(404, {})
            if not p.startswith("/rest/v1/"): return self.out(404, {})
            uid = self.uid()
            if not uid: return self.out(401, {"message": "permission denied", "code": "42501"})
            name = p[9:]
            if name.startswith("rpc/"):
                fn = name[4:]; b = self.body() or {}
                if not re.fullmatch(r"[a-z_]+", fn): return self.out(404, {})
                args = ",".join(f"{k} => %({k})s" for k in b)
                rows = self.run(f"select * from public.{fn}({args})", b, uid)
                if rows and len(rows[0]) == 1 and fn in rows[0]:
                    return self.out(200, rows[0][fn])
                return self.out(200, [dict(r) for r in rows] if rows is not None else None)
            table = name
            if table not in ("docs", "plans", "profiles", "teams", "seats"): return self.out(404, {})
            where, args, sel, order, conflict = [], {}, "*", "", None
            for i, (k, v) in enumerate(q):
                if k == "select": sel = v; continue
                if k == "order": col, d = v.split("."); order = f" order by {col} {d}"; continue
                if k == "on_conflict": conflict = v; continue
                op, val = v.split(".", 1)
                if op == "in":
                    vals = val.strip("()").split(","); where.append(f"{k}::text = any(%(a{i})s)"); args[f"a{i}"] = vals
                else:
                    where.append(f"{k} {OPS[op]} %(a{i})s"); args[f"a{i}"] = val
            w = (" where " + " and ".join(where)) if where else ""
            if method == "GET":
                return self.out(200, [dict(r) for r in self.run(f"select {sel} from public.{table}{w}{order}", args, uid)])
            if method == "DELETE":
                self.run(f"delete from public.{table}{w}", args, uid); return self.out(204)
            if method == "POST":
                b = self.body(); rows = b if isinstance(b, list) else [b]
                prefer = self.headers.get("Prefer", "")
                for r in rows:
                    cols = list(r.keys()); vals = [json.dumps(r[c]) if isinstance(r[c], (dict, list)) else r[c] for c in cols]
                    sql = f"insert into public.{table}({','.join(cols)}) values({','.join(['%s']*len(cols))})"
                    if "merge-duplicates" in prefer and conflict:
                        upd = ",".join(f"{c}=excluded.{c}" for c in cols if c not in conflict.split(","))
                        sql += f" on conflict({conflict}) do update set {upd}"
                    self.run(sql, vals, uid)
                return self.out(201)
            return self.out(405, {})
        except PgErr as e:
            st = 403 if e.code == "42501" else 400
            return self.out(st, {"code": e.code, "message": e.msg})
    def do_GET(self): self.handle_any("GET")
    def do_POST(self): self.handle_any("POST")
    def do_DELETE(self): self.handle_any("DELETE")

class PgErr(Exception):
    def __init__(s, code, msg): s.code = code; s.msg = msg

if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8140), H).serve_forever()
