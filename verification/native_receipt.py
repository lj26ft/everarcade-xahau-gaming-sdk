"""Read-only #115 VmExecutionReceipt byte-integrity verifier.
Based on pinned execution-core/src/vm/vm_receipt.rs and vm_execution.rs.
No package loader, VM invocation, authority or action authorization.
"""
from hashlib import sha256
from receipt import require,hash32
FIELDS=['receipt_id','package_root','prior_replay_root','next_replay_root','execution_root','checkpoint_root','anchor_root']
def H(*b):return sha256(b''.join(b)).digest()
def decode(blob):
    require(isinstance(blob,bytes) and 232<=len(blob)<=1024*1024,'receipt bounds')
    r={k:blob[i*32:(i+1)*32].hex() for i,k in enumerate(FIELDS)}
    n=int.from_bytes(blob[224:232],'little');require(n==1,'expected exactly one replay boundary diff')
    pos=232;d={}
    for name in ['key','before','after']:
        require(pos+8<=len(blob),'truncated string length')
        ln=int.from_bytes(blob[pos:pos+8],'little');pos+=8
        require(ln<=4096 and pos+ln<=len(blob),'string bounds')
        d[name]=blob[pos:pos+ln].decode('utf8');pos+=ln
    require(pos==len(blob),'trailing bytes')
    r['state_diff']=[d];return r
def verify_native_receipt(blob,*,expected_receipt_id,package_root,prior_replay_root,civilization_root,payload_root,checkpoint_root,prior_replay_value):
    r=decode(blob)
    # bincode encoding's first field is the 32-byte receipt ID; canonical hash clears it.
    require(H(bytes(32),blob[32:])==hash32(expected_receipt_id)==hash32(r['receipt_id']),'receipt ID')
    p=hash32(package_root);prior=hash32(prior_replay_root);cp=hash32(checkpoint_root)
    require(hash32(r['package_root'])==p and hash32(r['prior_replay_root'])==prior and hash32(r['checkpoint_root'])==cp,'package/prior/checkpoint pin mismatch')
    ex=H(p,hash32(civilization_root),hash32(payload_root)); nxt=H(prior,ex);anc=H(nxt,cp)
    require(hash32(r['execution_root'])==ex and hash32(r['next_replay_root'])==nxt and hash32(r['anchor_root'])==anc,'replay formula mismatch')
    require(r['state_diff']==[{'key':'__replay_root__','before':prior_replay_value.hex(),'after':nxt.hex()}],'state diff mismatch')
    return {'status':'NATIVE_RECEIPT_BYTES_AND_ROOTS_MATCH_SUPPLIED_INPUTS','receipt_id':r['receipt_id'],'package_root':r['package_root'],'native_runtime_replay':'NOT_RUN','authority':'NOT_ESTABLISHED'}
