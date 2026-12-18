/* SPDX-License-Identifier: Apache-2.0
 * Testnet-only prototype. The treasury owner is the sole operator.
 * No claim of world.evr verification. Fixed binary ABI (docs/TESTNET.md).
 */
typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long long u64;
typedef long long i64;
extern int _g(u32,u32);
extern i64 accept(u32,u32,u64);
extern i64 rollback(u32,u32,u64);
extern i64 otxn_type(void);
extern i64 otxn_field(u32,u32,u32);
extern i64 hook_account(u32,u32);
extern i64 state(u32,u32,u32,u32);
extern i64 state_set(u32,u32,u32,u32);
extern i64 util_sha512h(u32,u32,u32,u32);
extern i64 dice(u32);
#define P(x) ((u32)(unsigned long)(x))
#define GET(x,field) otxn_field(P(x),sizeof(x),field)
#define NO(msg) return rollback(P(msg),sizeof(msg)-1,1)
#define OK(msg) return accept(P(msg),sizeof(msg)-1,0)
#define MISSING (-5)
#define ACCOUNT 0x80001
#define DEST 0x80003
#define BLOB 0x7001a
#define INVOICE 0x50011
#define AMOUNT 0x60001
#define FLAGS 0x20002
#define SENDMAX 0x60009
#define DELIVERMIN 0x6000a
#define PATHS 0x120001
#define GET32(a) (((u32)(a)[0]<<24)|((u32)(a)[1]<<16)|((u32)(a)[2]<<8)|(a)[3])
#define PUT32(a,n) do{(a)[0]=(u8)((n)>>24);(a)[1]=(u8)((n)>>16);(a)[2]=(u8)((n)>>8);(a)[3]=(u8)(n);}while(0)
#define KEY(domain,src,out,guard) do { u8 material[33];material[0]=(domain);__builtin_memcpy(material+1,(src),32);if(util_sha512h(P(out),32,P(material),33)!=32){NO("HASH");}}while(0)
#define READ(buf,key) state(P(buf),sizeof(buf),P(key),32)
#define WRITE(buf,key) do{if(state_set(P(buf),sizeof(buf),P(key),32)!=sizeof(buf)){NO("STATE_WRITE");}}while(0)
i64 hook(u32 ctx) {
  _g(1,1);
  if(ctx != 0){NO("WEAK");}
  u8 me[20], sender[20];
  if(hook_account(P(me),20)!=20 || GET(sender,ACCOUNT)!=20){NO("ACCOUNT");}
  u32 diff=0;
  diff=(me[0]^sender[0])|(me[1]^sender[1])|(me[2]^sender[2])|(me[3]^sender[3])|(me[4]^sender[4])|(me[5]^sender[5])|(me[6]^sender[6])|(me[7]^sender[7])|(me[8]^sender[8])|(me[9]^sender[9])|(me[10]^sender[10])|(me[11]^sender[11])|(me[12]^sender[12])|(me[13]^sender[13])|(me[14]^sender[14])|(me[15]^sender[15])|(me[16]^sender[16])|(me[17]^sender[17])|(me[18]^sender[18])|(me[19]^sender[19]);
  i64 kind=otxn_type();
  if(diff){if(kind==99){NO("OPERATOR_ONLY");}OK("INCOMING");}
  if(kind==0){
    u8 invoice[32], ekey[32], rec[25], dst[20], amount[8], flags[4], extra[1024];
    if(GET(invoice,INVOICE)!=32||GET(dst,DEST)!=20||GET(amount,AMOUNT)!=8){NO("PAYMENT_FIELDS");}
    i64 fl=GET(flags,FLAGS);
    if(fl!=MISSING && (fl!=4 || (GET32(flags)&0x7fffffffu)!=0)){NO("PAYMENT_FLAGS");}
    if(GET(extra,SENDMAX)!=MISSING||GET(extra,DELIVERMIN)!=MISSING||GET(extra,PATHS)!=MISSING){NO("PAYMENT_PATH");}
    KEY(0,invoice,ekey,3);
    if(READ(rec,ekey)!=25||rec[0]!=4){NO("CLAIM_ABSENT_OR_USED");}
    diff=0;
    diff=(rec[1]^dst[0])|(rec[2]^dst[1])|(rec[3]^dst[2])|(rec[4]^dst[3])|(rec[5]^dst[4])|(rec[6]^dst[5])|(rec[7]^dst[6])|(rec[8]^dst[7])|(rec[9]^dst[8])|(rec[10]^dst[9])|(rec[11]^dst[10])|(rec[12]^dst[11])|(rec[13]^dst[12])|(rec[14]^dst[13])|(rec[15]^dst[14])|(rec[16]^dst[15])|(rec[17]^dst[16])|(rec[18]^dst[17])|(rec[19]^dst[18])|(rec[20]^dst[19]);
    if(diff||GET32(amount)!=0x40000000u||GET32(amount+4)!=GET32(rec+21)){NO("CLAIM_MISMATCH");}
    rec[0]=5; WRITE(rec,ekey); OK("CLAIM_PAID");
  }
  if(kind!=99){OK("OTHER");}
  u8 raw[102], ekey[32], old[64];
  i64 len=GET(raw,BLOB);
  u8 *b=raw;
  /* The serialized Blob may include a one-byte VL prefix, which is canonical for all supported sizes. */
  if(len>0 && len<=102 && raw[0]==len-1){b=raw+1;--len;}
  if(len<33){NO("BLOB");}
  KEY(0,b+1,ekey,5);
  if(READ(old,ekey)!=MISSING){NO("EVENT_USED");}
  if(b[0]==1 && len==37){
    u32 sides=GET32(b+33);
    if(sides<2||sides>1000000){NO("SIDES");}
    i64 v=dice(sides);
    if(v<0||v>=sides){NO("RNG_UNAVAILABLE");}
    u8 rec[5]={1,0,0,0,0};
    PUT32(rec+1,(u32)v); WRITE(rec,ekey);
    return accept(P(rec),5,0);
  }
  if(b[0]==2 && len==101){
    u8 akey[32], asset[36], marker[1]={2};
    KEY(1,b+33,akey,6);
    u32 revision=GET32(b+65);
    i64 n=READ(asset,akey);
    if(n==MISSING){if(revision!=1){NO("ASSET_REVISION");}}
    else {if(n!=36||GET32(asset)==0xffffffffu||revision!=GET32(asset)+1){NO("ASSET_REVISION");}}
    PUT32(asset,revision);
    __builtin_memcpy(asset+4,b+69,32);
    WRITE(asset,akey); WRITE(marker,ekey); OK("ASSET_RECORDED");
  }
  if(b[0]==3 && len==73){
    u8 akey[32], pkey[32], asset[36], prog[8], marker[1]={3};
    KEY(1,b+33,akey,8); KEY(2,b+33,pkey,9);
    if(READ(asset,akey)!=36){NO("ASSET_REQUIRED");}
    u32 revision=GET32(b+65),delta=GET32(b+69),total=0;
    if(delta==0||delta>100){NO("XP_CAP");}
    i64 n=READ(prog,pkey);
    if(n==MISSING){if(revision!=1){NO("XP_REVISION");}}
    else {if(n!=8||GET32(prog)==0xffffffffu||revision!=GET32(prog)+1){NO("XP_REVISION");}total=GET32(prog+4);}
    if(total>0xffffffffu-delta){NO("XP_OVERFLOW");}
    PUT32(prog,revision);PUT32(prog+4,total+delta);
    WRITE(prog,pkey);WRITE(marker,ekey);OK("XP_RECORDED");
  }
  if(b[0]==4 && len==57){
    u32 drops=GET32(b+53);
    if(drops==0||drops>100000){NO("REWARD_CAP");}
    u8 rec[25];rec[0]=4;
    __builtin_memcpy(rec+1,b+33,24);
    WRITE(rec,ekey); OK("CLAIM_AUTHORIZED");
  }
  NO("OP_OR_LENGTH");
}
