#!/usr/bin/env python3
"""Re-fetch public validated transactions; this is same-provider RPC recheck, not validator consensus proof."""
import json, sys, subprocess, concurrent.futures
from pathlib import Path
b=json.loads(Path(sys.argv[1]).read_text())
assert b['network']==21338 and b['status']=='PASS'
def get(method,params):
    p=subprocess.run(['curl','-fsS','--retry','2','--connect-timeout','8','--max-time','20','-H','Content-Type: application/json','--data-binary','@-','https://xahau-test.net/'],input=json.dumps({'method':method,'params':[params]}),text=True,capture_output=True,check=True)
    r=json.loads(p.stdout)['result'];assert not r.get('error');return r
assert get('server_info',{})['info']['network_id']==21338
def check(c):
    r=get('tx',{'transaction':c['hash'],'binary':False})
    assert r['validated'] is True and r['hash']==c['hash'] and r['ledger_index']==c['ledger_index'] and r['meta']==c['meta'],c['label']
    return {'label':c['label'],'hash':c['hash'],'ledger_index':r['ledger_index'],'result':r['meta']['TransactionResult'],'match':True}
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    results=list(pool.map(check,b['cases']))
print(json.dumps({'mode':'SAME_PROVIDER_RPC_RECHECK_NOT_INDEPENDENT_LEDGER_PROOF','network':21338,'status':'PASS','matches':len(results),'cases':results},indent=2))
