"""Offline HTTP smoke for Wrangler with synthetic local credentials and D1 only."""
import concurrent.futures
import json
from pathlib import Path
import sqlite3
import urllib.request
import urllib.error
import uuid
import sys

base='http://127.0.0.1:18624/api/ops/workforce-v10'
founder='synthetic_local_workforce_founder'
qa='synthetic_qa_local_key_only_123456789'
compliance='synthetic_compliance_local_key_123456789'

def call(body=None,key=None,token=founder,query=''):
    headers={'Content-Type':'application/json'}
    if token: headers['X-Founder-Token']=token
    if key: headers['X-Workforce-Review-Key']=key
    req=urllib.request.Request(base+query,headers=headers,data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req,timeout=20) as r: return r.status,json.load(r)
    except urllib.error.HTTPError as r: return r.code,json.load(r)

def post(action,**kwargs):
    code,out=call({'action':action,**kwargs})
    assert code==200,(code,out)
    return out

def attest(w,role,v,key,tag=None):
    return call({'action':'submit_review','id':w['id'],'digest':w['digest'],'role':role,'verdict':v,
                 'feedback':'Synthetic independent fixture check only.','attestation_id':tag or str(uuid.uuid4()),
                 'reviewer':'founder','origin':'approved_model'},key)

def work(i):
    code,out=call(query='?id='+i)
    assert code==200,(code,out)
    return out['work']

assert call(token=None)[0]==401
assert call(token='wrong')[0]==401
assert call({'action':'init'},token=None)[0]==401
_,r=call()
assert r['enabled'] and not r['ready'] and r['models_enabled'] is False and r['external_tools_enabled'] is False
assert post('init')['state']=='blocked_governance'
dbpath=next(Path(sys.argv[1]).resolve().rglob('*.sqlite'))
with sqlite3.connect(dbpath) as d:
    d.execute('CREATE TABLE system_controls(key TEXT PRIMARY KEY,value TEXT NOT NULL)')
    d.execute("INSERT INTO system_controls VALUES ('emergency_stop','false')")
assert post('init')['ready']
assert call({'action':'publish'})[0]==400
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    results=list(pool.map(lambda _:post('tick'),range(4)))
assert sum(x['state']=='waiting_review' for x in results)==1,results
obj=next(x['id'] for x in results if x['state']=='waiting_review')
draft=work(obj)
assert draft['state']=='waiting_review' and draft['revision']==0
assert draft['author']=='EMP-009'
assert set(json.loads(draft['draft']))=={'type','caption','channel','paid','revision'}
assert post('dispatch_internal',id=obj)['state']=='waiting_independent_reviews'
assert attest(draft,'qa','accept',compliance)[0]==403
assert attest(draft,'qa','accept',None)[0]==403
key=str(uuid.uuid4())
assert attest(draft,'qa','accept',qa,key)[1]['state']=='review_recorded'
assert attest(draft,'qa','accept',qa,key)[1]['replay']
assert attest(draft,'qa','accept',qa)[1]['state']=='review_exists'
assert attest(draft,'compliance','reject',compliance)[1]['state']=='changes_requested'
assert post('dispatch_internal',id=obj)['state']=='waiting_independent_reviews'
assert post('revise',id=obj)['state']=='waiting_review'
new=work(obj)
assert new['digest']!=draft['digest'] and new['revision']==1
assert attest(draft,'qa','accept',qa)[1]['state']=='stale_or_invalid_digest'
assert attest(new,'compliance','accept',compliance)[1]['state']=='review_recorded'
assert post('dispatch_internal',id=obj)['state']=='waiting_independent_reviews'
assert attest(new,'qa','accept',qa)[1]['state']=='review_recorded'
with sqlite3.connect(dbpath) as d: d.execute("UPDATE system_controls SET value='true' WHERE key='emergency_stop'")
assert post('dispatch_internal',id=obj)['state']=='blocked_governance'
assert post('tick')['state']=='blocked_governance'
with sqlite3.connect(dbpath) as d: d.execute("UPDATE system_controls SET value='false' WHERE key='emergency_stop'")
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    results=list(pool.map(lambda _:post('dispatch_internal',id=obj),range(3)))
receipt=results[0]['receipt']
assert all(x['state']=='verified_internal_candidate' and x['receipt']==receipt for x in results)
assert receipt['digest']==new['digest'] and work(obj)['state']=='verified_internal_candidate'
assert all(x['origin']=='authenticated_human' for x in work(obj)['reviews'])
with sqlite3.connect(dbpath) as d:
    assert d.execute('SELECT COUNT(*) FROM p2v10_deliverables').fetchone()[0]==1
    assert d.execute('SELECT COUNT(*) FROM p2v10_objectives').fetchone()[0]==1
# The same Cairo half-day must not create another objective after release.
assert post('tick')['state']=='idle_or_waiting'
print('PASS official local Pages/Miniflare D1: authentication and secret separation, status/SQL init, concurrent claim, same-slot quota, independent reviews, digest invalidation and two new approvals, emergency stop, one receipt and no outbound action.')
# Local-only fault fixture. Existing first objective was completed by smoke above.
with sqlite3.connect(dbpath) as d:
    fixture=d.execute('SELECT id,cairo_day,due,topic FROM p2v10_objectives').fetchone()
    original,day,due,topic=fixture
    d.execute("UPDATE p2v10_objectives SET slot=? WHERE id=?",(day+'/synthetic-old',original))
    reclaimed='WV10-'+'a'*24
    d.execute("INSERT INTO p2v10_objectives(id,slot,cairo_day,due,topic,state,lease,lease_until,attempts,updated) VALUES(?,?,?,?,?,'executing','expired',0,2,?)",
              (reclaimed,day+'/synthetic-lease',day,due,topic,due))
assert post('tick')['id']==reclaimed
assert work(reclaimed)['state']=='waiting_review'
with sqlite3.connect(dbpath) as d:
    d.execute("UPDATE p2v10_objectives SET state='executing',lease='expired',lease_until=0,attempts=3 WHERE id=?",(reclaimed,))
assert post('tick')['state']=='idle_or_waiting'
assert work(reclaimed)['state']=='blocked_retry_budget'
with sqlite3.connect(dbpath) as d: assert d.execute('SELECT COUNT(*) FROM p2v10_objectives').fetchone()[0]==2
print('PASS Miniflare D1 synthetic lease recovery, exhausted lease blocked and Cairo-day quota enforced across slots.')
