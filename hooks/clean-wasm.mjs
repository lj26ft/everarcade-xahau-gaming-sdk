import {readFileSync,writeFileSync} from 'node:fs';
const src=readFileSync(process.argv[2]);let p=8;const out=[src.subarray(0,8)];
function read(b,at){let n=0,s=0;while(true){const x=b[at++];n|=(x&127)<<s;if(!(x&128))return[n,at];s+=7;if(s>28)throw Error('invalid LEB');}}
function leb(n){const a=[];do{let x=n&127;n>>>=7;a.push(x|(n?128:0));}while(n);return Buffer.from(a);}
while(p<src.length){const id=src[p++];const [len,start]=read(src,p);p=start+len;let data=src.subarray(start,p);if(id===0)continue;
if(id===7){let [count,i]=read(data,0);let entries=[];while(count--){let from=i;const [n,j]=read(data,i);const name=data.subarray(j,j+n).toString();i=j+n+1;[,i]=read(data,i);if(name==='hook'||name==='cbak')entries.push(data.subarray(from,i));}data=Buffer.concat([leb(entries.length),...entries]);}
out.push(Buffer.from([id]),leb(data.length),data);}
const result=Buffer.concat(out);if(!WebAssembly.validate(result))throw Error('invalid wasm');writeFileSync(process.argv[3],result);console.log(WebAssembly.Module.exports(new WebAssembly.Module(result)));
