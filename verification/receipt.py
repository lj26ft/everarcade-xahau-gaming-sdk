"""Read-only verifier for the PUBLIC world.evr.commitment.v1 MMR profile.
Not a verifier for the unreleased governed host or an execution/authority proof.
"""
import hashlib,json,re

def require(ok,msg):
    if not ok: raise ValueError(msg)
def canonical(value):
    # Reference-vector JSON encoding; restrict noninteger numbers and non-ASCII text
    # pending codec interoperability for other profiles.
    def valid(x):
        if x is None or isinstance(x,bool):return
        if type(x) is int: require(-(2**53-1)<=x<=2**53-1,'unsafe integer');return
        if isinstance(x,str):require(x.isascii(),'non-ASCII outside supported profile');return
        if isinstance(x,list):
            for i in x:valid(i)
        elif isinstance(x,dict):
            for k,v in x.items():require(isinstance(k,str),'bad object key');valid(k);valid(v)
        else:raise ValueError('noncanonical value')
    valid(value)
    return json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False).encode()
def hash32(x):
    require(isinstance(x,str) and re.fullmatch('[a-f0-9]{64}',x) is not None,'invalid hash')
    return bytes.fromhex(x)
def sha(tag,*parts):return hashlib.sha256(tag.encode()+b''.join(parts)).digest()
PROFILE='world.evr.commitment.v1'
def leaf(receipt):return sha('world.evr.receipt.leaf.v1',canonical(receipt))
def node(l,r):return sha('world.evr.receipt.node.v1',l,r)
def peak_heights(n):return [i for i in range(n.bit_length()-1,-1,-1) if n>>i&1]
def mmr_root(peaks,count):
    require(type(count) is int and 0<=count<2**64,'bad receipt count')
    require(len(peaks)==len(peak_heights(count)) and all(len(x)==32 for x in peaks),'bad peak count')
    return sha('world.evr.receipt.root.v1',count.to_bytes(8,'big'),*peaks) if count else sha('world.evr.receipt.empty.v1')
def build_root(receipts):
    p=[]
    for receipt in receipts:
        x=leaf(receipt);height=0
        while p and p[-1][0]==height:
            x=node(p.pop()[1],x);height+=1
        p.append((height,x))
    return mmr_root([x[1] for x in p],len(receipts))
def verify_receipt(receipt,proof,*,expected_root,expected_checkpoint_hash,expected_world,expected_tick,expected_sequence,expected_index,expected_count):
    require(set(proof)=={'version','commitment_profile','world_id','receipt_index','receipt_count','leaf_hash','siblings','peaks','receipt_root','checkpoint_hash'},'proof shape')
    require(proof['version']=='world.evr.receipt_proof.v1' and proof['commitment_profile']==PROFILE and receipt['commitment_profile']==PROFILE,'profile/version mismatch')
    require(receipt['protocol_version']=='world.evr.protocol.v1','protocol version')
    require(receipt['world_id']==proof['world_id']==expected_world,'world mismatch')
    require(type(receipt['tick']) is int and type(receipt['sequence']) is int and receipt['tick']==expected_tick and receipt['sequence']==expected_sequence,'tick/sequence mismatch')
    require('payload' in receipt and ('action_hash' in receipt or 'input_hash' in receipt),'missing receipt fields')
    hash32(receipt['state_root'])
    for k in ('action_hash','input_hash'):
        if k in receipt:hash32(receipt[k])
    idx=proof['receipt_index'];count=proof['receipt_count']
    require(type(idx) is int and type(count) is int and 0<=idx<count<2**64 and idx==expected_index and count==expected_count,'index/count mismatch')
    root=hash32(expected_root); require(hash32(proof['receipt_root'])==root,'root pin')
    require(hash32(proof['checkpoint_hash'])==hash32(expected_checkpoint_hash),'checkpoint pin')
    cur=leaf(receipt);require(cur==hash32(proof['leaf_hash']),'receipt leaf mismatch')
    heights=peak_heights(count);peaks=[hash32(p) for p in proof['peaks']]
    require(len(peaks)==len(heights),'peak count')
    start=0
    for k,height in enumerate(heights):
        size=1<<height
        if start<=idx<start+size:break
        start+=size
    local=idx-start; siblings=proof['siblings'];require(isinstance(siblings,list) and len(siblings)==height,'path length')
    for level,s in enumerate(siblings):
        require(set(s)=={'position','hash'},'sibling shape')
        pos='left' if local>>level&1 else 'right'
        require(s['position']==pos,'sibling orientation')
        other=hash32(s['hash']);cur=node(other,cur) if pos=='left' else node(cur,other)
    require(peaks[k]==cur and peaks.count(cur)==1,'peak position')
    require(mmr_root(peaks,count)==root,'receipt root mismatch')
    return {'status':'RECEIPT_INCLUSION_VERIFIED','world':expected_world,'receipt_root':expected_root,'receipt_index':idx,'execution_authority':'NOT_ESTABLISHED_BY_INCLUSION'}
def verify_checkpoint(cp,expected_hash,*,expected_world,previous_hash):
    require(set(cp)=={'version','world_id','checkpoint_index','start_tick','end_tick','receipt_count','state_root','receipt_root','continuity_root','world_hash','previous_checkpoint_hash','created_at_logical_tick'},'checkpoint schema')
    require(cp['version']=='world.evr.checkpoint.v1' and cp['world_id']==expected_world,'checkpoint world/version')
    for k in ('checkpoint_index','start_tick','end_tick','receipt_count','created_at_logical_tick'):
        require(type(cp[k]) is int and 0<=cp[k]<2**53,'checkpoint integer')
    require(cp['start_tick']<=cp['end_tick']<=cp['created_at_logical_tick'],'checkpoint tick range')
    require(hash32(cp['previous_checkpoint_hash'])==hash32(previous_hash),'previous checkpoint')
    w=sha('world.evr.world_hash.v1',*[hash32(cp[k]) for k in ('state_root','receipt_root','continuity_root')])
    require(w==hash32(cp['world_hash']),'world hash mismatch')
    require(sha('world.evr.checkpoint.v1',canonical(cp))==hash32(expected_hash),'checkpoint digest')
    return {'status':'CHECKPOINT_HASH_VERIFIED','checkpoint_hash':expected_hash,'receipt_root':cp['receipt_root'],'receipt_count':cp['receipt_count'],'world_hash':cp['world_hash'],'authority':'NOT_ESTABLISHED_BY_HASH'}
def strict_load(stream):
    def pairs(p):
        obj={}
        for k,v in p:
            require(k not in obj,'duplicate JSON member');obj[k]=v
        return obj
    return json.load(stream,object_pairs_hook=pairs,parse_constant=lambda _: (_ for _ in ()).throw(ValueError('non-finite JSON')))
def expand_public_vectors(vectors):
    """Recreate the public reference generator's exact receipt bytes; pinned expected roots/proofs are original."""
    def rec(i):
        h=lambda s:hashlib.sha256(s.encode()).hexdigest()
        return {'world_id':'world:test:v1','tick':i,'sequence':i,'input_hash':h(f'input:{i}'),'state_root':h(f'state:{i}'),'payload':{'event':'tick','value':i},'protocol_version':'world.evr.protocol.v1','commitment_profile':PROFILE}
    for v in vectors['vectors']:
        v['receipts']=[rec(i) for i in range(v['receipt_count'])]
    return vectors
