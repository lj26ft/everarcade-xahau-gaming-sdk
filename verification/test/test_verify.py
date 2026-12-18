import copy,json,io,unittest
from pathlib import Path
from receipt import *
from ledger import verify_ledger
from native_receipt import verify_native_receipt,H
E=Path(__file__).resolve().parents[1]/'evidence'
V=expand_public_vectors(json.loads((E/'world-evr-receipt-vectors.json').read_text()))
P=json.loads((E/'provider-pins.json').read_text())

def receipt_case():
    c=next(c for c in V['vectors'] if c['name']=='seven-receipts');p=c['proofs'][1];i=p['receipt_index']
    return copy.deepcopy(c['receipts'][i]),copy.deepcopy(p),dict(expected_root=c['receipt_root'],expected_checkpoint_hash='00'*32,expected_world='world:test:v1',expected_tick=i,expected_sequence=i,expected_index=i,expected_count=len(c['receipts']))

def native_fixture():
    # Construct independently from pinned documented encoding and VM formulas; NOT native execution.
    p,prior,civ,payload,cp=[H(bytes([i])) for i in range(1,6)];before=b'prior'
    ex=H(p,civ,payload);nxt=H(prior,ex);anc=H(nxt,cp)
    def st(s):b=s.encode();return len(b).to_bytes(8,'little')+b
    body=p+prior+nxt+ex+cp+anc+(1).to_bytes(8,'little')+st('__replay_root__')+st(before.hex())+st(nxt.hex())
    rid=H(bytes(32),body)
    return rid+body,dict(expected_receipt_id=rid.hex(),package_root=p.hex(),prior_replay_root=prior.hex(),civilization_root=civ.hex(),payload_root=payload.hex(),checkpoint_root=cp.hex(),prior_replay_value=before)

class TestVerifiers(unittest.TestCase):
    def test_public_roots(self):
        for c in V['vectors']:
            if c['expected']=='pass':
                with self.subTest(c=c['name']):self.assertEqual(build_root(c['receipts']).hex(),c['receipt_root'])
    def test_public_proofs(self):
        for c in V['vectors']:
            if c['expected']!='pass':continue
            for p in c['proofs']:
                i=p['receipt_index'];self.assertEqual(verify_receipt(c['receipts'][i],p,expected_root=c['receipt_root'],expected_checkpoint_hash='00'*32,expected_world='world:test:v1',expected_tick=i,expected_sequence=i,expected_index=i,expected_count=len(c['receipts']))['status'],'RECEIPT_INCLUSION_VERIFIED')
    def test_receipt_mutations(self):
        for field,val in [('world_id','other'),('tick',-1),('sequence',-1),('payload',{}),('state_root','0'*64),('commitment_profile','world.evr.commitment.legacy'),('protocol_version','unknown')]:
            r,p,t=receipt_case();r[field]=val
            with self.subTest(field=field),self.assertRaises(ValueError):verify_receipt(r,p,**t)
    def test_proof_mutations(self):
        for field,val in [('receipt_count',99),('receipt_index',0),('checkpoint_hash','a'*64),('receipt_root','a'*64),('leaf_hash','a'*64),('version','legacy'),('commitment_profile','legacy')]:
            r,p,t=receipt_case();p[field]=val
            with self.subTest(field=field),self.assertRaises(ValueError):verify_receipt(r,p,**t)
        for mutation in ['sibling','direction','peaks','missing','extra']:
            r,p,t=receipt_case()
            if mutation=='sibling':p['siblings'][0]['hash']='0'*64
            if mutation=='direction':p['siblings'][0]['position']='right' if p['siblings'][0]['position']=='left' else 'left'
            if mutation=='peaks':p['peaks'].reverse()
            if mutation=='missing':p['siblings'].pop()
            if mutation=='extra':p['extra']=True
            with self.subTest(mutation=mutation),self.assertRaises(ValueError):verify_receipt(r,p,**t)
    def test_duplicate_json(self):
        with self.assertRaises(ValueError):strict_load(io.StringIO('{"a":1,"a":2}'))
    def test_checkpoint(self):
        cp={'version':'world.evr.checkpoint.v1','world_id':'w','checkpoint_index':0,'start_tick':0,'end_tick':1,'receipt_count':1,'state_root':'1'*64,'receipt_root':'2'*64,'continuity_root':'3'*64,'previous_checkpoint_hash':'0'*64,'created_at_logical_tick':1}
        cp['world_hash']=sha('world.evr.world_hash.v1',*[hash32(cp[k]) for k in ('state_root','receipt_root','continuity_root')]).hex()
        pin=sha('world.evr.checkpoint.v1',canonical(cp)).hex()
        verify_checkpoint(cp,pin,expected_world='w',previous_hash='0'*64)
        cp['state_root']='4'*64
        with self.assertRaises(ValueError):verify_checkpoint(cp,pin,expected_world='w',previous_hash='0'*64)
    def test_real_ledgers(self):
        for p in P:
            r=json.loads((E/f"xahau-ledger-{p['index']}.json").read_text());v=verify_ledger(r,expected_ledger_hash=p['provider_reported_hash'],expected_index=p['index'],expected_txid=p['transaction_id'])
            self.assertEqual(v['consensus_finality'],'NOT_ESTABLISHED_BY_THIS_VERIFIER')
    def test_ledger_mutations(self):
        p=P[0]
        for case in ['header','tx','meta','remove','duplicate','wrong_hash','wrong_index','absent','invalid_hex']:
            r=json.loads((E/f"xahau-ledger-{p['index']}.json").read_text());l=r['result']['ledger'];t=dict(expected_ledger_hash=p['provider_reported_hash'],expected_index=p['index'],expected_txid=p['transaction_id'])
            def flip(s):return ('00' if s[:2]!='00' else '01')+s[2:]
            if case=='header':l['ledger_data']=flip(l['ledger_data'])
            if case=='tx':l['transactions'][0]['tx_blob']=flip(l['transactions'][0]['tx_blob'])
            if case=='meta':l['transactions'][0]['meta']=flip(l['transactions'][0]['meta'])
            if case=='remove':l['transactions'].pop()
            if case=='duplicate':l['transactions'].append(l['transactions'][0])
            if case=='wrong_hash':t['expected_ledger_hash']='0'*64
            if case=='wrong_index':t['expected_index']+=1
            if case=='absent':t['expected_txid']='0'*64
            if case=='invalid_hex':l['transactions'][0]['meta']='gg'
            with self.subTest(case=case),self.assertRaises(ValueError):verify_ledger(r,**t)
    def test_native_wire_fixture(self):
        b,t=native_fixture();self.assertEqual(verify_native_receipt(b,**t)['native_runtime_replay'],'NOT_RUN')
    def test_native_mutations(self):
        b,t=native_fixture()
        for index in [0,32,64,96,128,160,192,224,232,len(b)-1]:
            a=bytearray(b);a[index]^=1
            with self.subTest(index=index),self.assertRaises((ValueError,UnicodeError)):verify_native_receipt(bytes(a),**t)
        for a in [b[:-1],b+b'\0',b'fixture',b'vm_receipt.bin']:
            with self.assertRaises(ValueError):verify_native_receipt(a,**t)
        for field in ('package_root','prior_replay_root','civilization_root','payload_root','checkpoint_root'):
            x={**t,field:'f'*64}
            with self.subTest(field=field),self.assertRaises(ValueError):verify_native_receipt(b,**x)
if __name__=='__main__':unittest.main()
