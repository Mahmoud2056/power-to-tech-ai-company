"""Local-only HTTP readiness/auth probe for the scheduler; no provider or token needed."""
import json
from pathlib import Path
import sqlite3
import sys
import urllib.request, urllib.error
base='http://127.0.0.1:18625'
key='fixture_scheduler_only_abcdefghijklmn0123456789'
founder='fixture_founder_distinct_from_schedule_key_only'
scheduled='/api/ops/workforce-v10-scheduled'
def call(path, method='GET',token=None,body=None):
 headers={'Authorization':'Bearer '+token} if token else {}
 if body is not None: headers['Content-Type']='application/json'
 request=urllib.request.Request(base+path,method=method,headers=headers,data=json.dumps(body).encode() if body is not None else None)
 try:
  with urllib.request.urlopen(request, timeout=20) as r: return r.status,json.load(r)
 except urllib.error.HTTPError as r: return r.code,json.load(r)
assert call(scheduled)[0]==401
assert call(scheduled,token=founder)[0]==401
assert call('/api/ops/workforce-v10',token=key)[0]==401
assert call(scheduled+'?slot=manual','POST',key)[0]==400
assert call(scheduled,'POST',key,{})[0]==400
assert call(scheduled,token=key)[1]['state'] in {'blocked_setup','initialized'}
db=next(Path(sys.argv[1]).resolve().rglob('*.sqlite'))
with sqlite3.connect(db) as c:
 c.executescript("CREATE TABLE IF NOT EXISTS system_controls(key TEXT PRIMARY KEY,value TEXT NOT NULL); INSERT OR IGNORE INTO system_controls VALUES('emergency_stop','false');")
assert call('/api/ops/workforce-v10','POST',founder,{'action':'init'})[1]['ready']
with sqlite3.connect(db) as c: c.executescript(Path('docs/ops/workforce-v10-schedule-preview.sql').read_text())
status=call(scheduled,token=key)[1]
assert status['ready'] and not status['review_adapter_bound'] and not status['external_tools'],status
check=call(scheduled,'POST',key)[1]
assert check['state'] in {'outside_cairo_window','reviewer_unavailable'},check
print('PASS actual local Wrangler Pages scheduled route: 401/400 negative checks, distinct Founder channel, D1 schema setup, GET readiness and safely blocked unbound/outside-window tick')
