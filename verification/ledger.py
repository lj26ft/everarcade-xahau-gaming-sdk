"""Independent transaction+metadata inclusion against an externally authenticated ledger hash.
Does NOT authenticate validator votes or provider 'validated' flags.
Only the v1 16-way transaction SHAMap and 118-byte Xahau ledger header profile.
"""
import hashlib

def require(ok, msg):
    if not ok: raise ValueError(msg)

def hexbytes(s, n=None):
    require(isinstance(s,str) and len(s)%2==0 and all(x in '0123456789abcdefABCDEF' for x in s), 'malformed hex')
    b=bytes.fromhex(s)
    require(n is None or len(b)==n, 'wrong length')
    return b

def h(prefix,*args):
    return hashlib.sha512(prefix+b''.join(args)).digest()[:32]

def vl(data):
    n=len(data)
    if n<=192: prefix=bytes([n])
    elif n<=12480:
        x=n-193; prefix=bytes([193+(x>>8),x&255])
    elif n<=918744:
        x=n-12481; prefix=bytes([241+(x>>16),(x>>8)&255,x&255])
    else: raise ValueError('oversize VL')
    return prefix+data

def txid(tx): return h(b'TXN\0',tx)
def leaf(tx,meta): return h(b'SND\0',vl(tx),vl(meta),txid(tx))
def branch(items,depth=0):
    require(depth<64,'duplicate keys / invalid trie depth')
    groups=[[] for _ in range(16)]
    for k,v in items:
        nibble=(k[depth//2]>>(4 if depth%2==0 else 0))&15
        groups[nibble].append((k,v))
    children=[bytes(32) if not g else g[0][1] if len(g)==1 else branch(g,depth+1) for g in groups]
    return h(b'MIN\0',*children) if items else bytes(32)

def verify_ledger(response, *, expected_ledger_hash, expected_index, expected_txid):
    """Expected hash must come from independently authenticated policy, never response itself."""
    require(isinstance(expected_index,int) and not isinstance(expected_index,bool) and 0<expected_index<2**32,'wrong index')
    trust=hexbytes(expected_ledger_hash,32); target=hexbytes(expected_txid,32)
    r=response['result']; l=r['ledger']; header=hexbytes(l['ledger_data'],118)
    require(h(b'LWR\0',header)==trust,'ledger header hash mismatch')
    require(hexbytes(r['ledger_hash'],32)==trust,'reported ledger hash mismatch')
    require(int.from_bytes(header[:4],'big')==expected_index and r['ledger_index']==expected_index,'ledger index mismatch')
    require(l['closed'] is True,'not closed')
    txs=l['transactions']; require(isinstance(txs,list) and 0<len(txs)<=10000,'bad transaction count')
    items=[]; seen=set(); match=None
    for item in txs:
        require(set(item)=={'tx_blob','meta'},'unknown binary transaction shape')
        tx=hexbytes(item['tx_blob']); meta=hexbytes(item['meta'])
        require(0<len(tx)<=918744 and 0<len(meta)<=918744,'bad binary length')
        k=txid(tx); require(k not in seen,'duplicate transaction');seen.add(k)
        items.append((k,leaf(tx,meta)))
        if k==target: match=(tx,meta)
    root=branch(items)
    require(root==header[44:76],'transaction root mismatch')
    require(match is not None,'transaction absent')
    return {'status':'INCLUSION_VERIFIED_AGAINST_SUPPLIED_HASH','ledger_hash':trust.hex().upper(),'ledger_index':expected_index,'transaction_root':root.hex().upper(),'transactions':len(items),'transaction_id':target.hex().upper(),'tx_blob':match[0].hex().upper(),'meta':match[1].hex().upper(),'consensus_finality':'NOT_ESTABLISHED_BY_THIS_VERIFIER'}
