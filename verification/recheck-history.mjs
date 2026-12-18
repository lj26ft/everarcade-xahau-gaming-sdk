import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {verifyHistoricalTransactions} from './finality.mjs';
const j=name=>JSON.parse(readFileSync(new URL('./evidence/'+name+'.json',import.meta.url)));
const PIN='59df5502b72bc32dc25ec5f43260b78157cdeaa2003935bc82deaa332fb827e1';
// Fixed target IDs are independently chosen from the original SDK transcript.
const targets=[
 [15036528,"8E63A2E184BC50F504CFE898BA48224AFB37A4C5939B5808BDFAFF4246C44D2D","tesSUCCESS"],
 [15036536,"B9CF7EFF31C96FDDA28B459CB21A6CE10271E02835937FF069E8FF1274A141D6","tesSUCCESS"],
 [15036541,"5AE52F267F1D33F303149A610B732961E23E77B0225836F00E693EE8E847872F","tesSUCCESS"],
 [15036547,"3AB49A824F48BD59E33C53F6DDC1397305DAEBEB36FF15AD4EAE563C72F66E05","tesSUCCESS"],
 [15036552,"57DB6AD7D30BE0CDFBDB2A77166FCB33EF9A2DC2C42FCAF95327B2C3585A5BF8","tecHOOK_REJECTED"],
 [15036557,"61BEB0FB51B46EF5771BAC4057C631A546A0BCD9940D9E17B4D0FA3AD26E3FE6","tecHOOK_REJECTED"],
 [15036565,"9A89CDE8DECE9B3EDCE95B8A24252C1D0FADBF270E7CC5A2764785B600F6600B","tesSUCCESS"],
 [15036572,"3208DA756206E3B62B65DB6D9533B29998BFD60219EC85B22C2AEFE114F4FCEF","tesSUCCESS"],
 [15036577,"2380A39A2CD57634D6F0C451684C4691811DA5C262D3297F46877665F7A01821","tecHOOK_REJECTED"],
 [15036583,"6AA374557D9E905C006847C960312240D3FA6EF5C297FE75283926EEF0894C30","tesSUCCESS"],
 [15036590,"0DD1C9A9D3AE36F289BAB57ECEFC166B3CEBA3947CFBA8762BF9677D30F1B2C7","tecHOOK_REJECTED"],
 [15036596,"649CDC337D504F4AA802A6F2D1050303EE24191EFC76F1666CC1E96DD43D4453","tesSUCCESS"],
 [15036602,"0C2CC39D7487D9AAE61FEC0284EB4BE987DAD09F9137C1C351E05884E13B6752","tecHOOK_REJECTED"],
 [15036608,"3756CE5CCC921A668B19371EAB72B0F8F507BF73F297E3C8DCDDD52E3BB5E898","tesSUCCESS"],
 [15036614,"14D12DDAB0FD9A9C8A6E3AB535E73035C038D7A4C7D7E74A63EBD8EBF0AD3605","tecHOOK_REJECTED"]
];
export const fixture=()=>({policy:j('finality-policy'),proof:j('finality-proof'),ancestry:j('historical-headers'),cases:targets.map(([index,transactionId])=>({index,transactionId,ledger:[15036547,15036572,15036583,15036608,15036614].includes(index)?j('xahau-ledger-'+index):j('historical-extra-ledgers')[String(index)]}))});
export function run(f=fixture()){
 const r=verifyHistoricalTransactions(f.policy,f.proof,PIN,f.ancestry,f.cases);
 for(const [i,t] of r.transactions.entries())if(t.metadata.TransactionResult!==targets[i][2])throw Error('unexpected transaction result');
 return r;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const r=run();
 console.log(JSON.stringify({...r,transactions:r.transactions.map(t=>({ledgerIndex:t.ledgerIndex,ledgerHash:t.ledgerHash,transactionId:t.transactionId,result:t.metadata.TransactionResult}))},null,2));
}
