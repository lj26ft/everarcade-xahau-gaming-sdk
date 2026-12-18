"""Run public vectors and historical binary ledger reconstruction, without network."""
import json
from pathlib import Path
from receipt import strict_load,build_root,verify_receipt,expand_public_vectors
from ledger import verify_ledger
E=Path(__file__).resolve().parent/'evidence'
def load(name):
    with (E/name).open() as f:return strict_load(f)
v=expand_public_vectors(load('world-evr-receipt-vectors.json'));roots=proofs=0
for c in v['vectors']:
    if c['expected']!='pass':continue
    if build_root(c['receipts']).hex()!=c['receipt_root']:raise ValueError('root mismatch')
    roots+=1
    for p in c['proofs']:
        i=p['receipt_index'];verify_receipt(c['receipts'][i],p,expected_root=c['receipt_root'],expected_checkpoint_hash='00'*32,expected_world='world:test:v1',expected_tick=i,expected_sequence=i,expected_index=i,expected_count=len(c['receipts']));proofs+=1
results=[]
for p in load('provider-pins.json'):
    results.append(verify_ledger(load(f"xahau-ledger-{p['index']}.json"),expected_ledger_hash=p['provider_reported_hash'],expected_index=p['index'],expected_txid=p['transaction_id']))
if results!=load('verified-ledgers.json'):raise ValueError('ledger evidence differs')
print(json.dumps({'status':'PASS','public_receipt_roots':roots,'public_receipt_proofs':proofs,'real_binary_ledgers':len(results),'committed_transaction_metadata_pairs':sum(r['transactions'] for r in results),'hash_source':'SAME_PROVIDER_NOT_INDEPENDENTLY_AUTHENTICATED','native_host_replay':'NOT_RUN','consensus_finality':'NOT_ESTABLISHED','joint_world_chain_binding':'NOT_ESTABLISHED'},indent=2))
