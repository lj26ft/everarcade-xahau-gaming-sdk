import {readFileSync} from 'node:fs';
import {verifyFinalizedTransaction} from './finality.mjs';
const j=name=>JSON.parse(readFileSync(new URL('./evidence/'+name+'.json',import.meta.url)));
const PIN='59df5502b72bc32dc25ec5f43260b78157cdeaa2003935bc82deaa332fb827e1';
const a=verifyFinalizedTransaction(j('finality-policy'),j('finality-proof'),PIN,j('current-ledger'),j('current-ledger-inclusion').transaction_id);
console.log(JSON.stringify({status:a.status,finality:a.finality,transactionId:a.transactionId,worldBinding:a.worldBinding},null,2));
