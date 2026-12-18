"""Independent Python header-chain/SHAMap implementation.
Anchor hash is pinned from the separately verified JS four-validator quorum.
This script does not itself verify validator signatures.
"""
import json
from pathlib import Path
from ledger import h,hexbytes,require,verify_ledger

ROOT=Path(__file__).resolve().parent
def read(name): return json.loads((ROOT/'evidence'/name).read_text())

def main():
    ancestry=read('historical-headers.json')
    anchor=hexbytes(read('finality-proof.json')['ledgerHeader'],118)
    expected_hash=hexbytes('E1A0A69DD9346C539696DE793FC0569F14D3666FCD2DACB860FBDFBE0A68033A',32)
    require(h(b'LWR\0',anchor)==expected_hash,'anchor')
    index=int.from_bytes(anchor[:4],'big')
    require(index==ancestry['anchorIndex']==15038390,'anchor index')
    require(ancestry['oldestIndex']==15036528 and len(ancestry['headers'])==1862,'scope')
    headers={}
    for raw in ancestry['headers']:
        index-=1
        b=hexbytes(raw,118);v=h(b'LWR\0',b)
        require(index==int.from_bytes(b[:4],'big') and v==anchor[12:44],'parent chain')
        headers[index]=v.hex().upper()
        anchor=b
    require(index==15036528,'oldest index')
    original=json.loads((ROOT.parent/'testnet/evidence/complete-testnet-run.json').read_text())['cases']
    extra=read('historical-extra-ledgers.json')
    results=[]
    for c in original:
        i=c['ledger_index'];r=extra.get(str(i))
        if r is None:r=read(f'xahau-ledger-{i}.json')
        result=verify_ledger(r,expected_ledger_hash=headers[i],expected_index=i,expected_txid=c['hash'])
        results.append({'ledgerIndex':i,'ledgerHash':headers[i],'transactionId':c['hash'],'binaryPairs':result['transactions']})
    require(len(results)==15 and len({x['transactionId'] for x in results})==15,'target count')
    print(json.dumps({'status':'ANCESTRY_AND_INCLUSION_RECONSTRUCTED_AGAINST_PINNED_QUORUM_ANCHOR','anchorHash':expected_hash.hex().upper(),'headerLinks':len(headers),'binaryPairs':sum(x['binaryPairs'] for x in results),'transactions':results,'validatorSignatures':'VERIFIED_SEPARATELY_IN_JS','worldBinding':'NOT_ESTABLISHED'},indent=2))
if __name__=='__main__':main()
