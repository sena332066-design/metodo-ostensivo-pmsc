'use strict';
const assert=require('node:assert/strict');require('../mo-nc-long.js');
const c=globalThis.MO_NCL.coverage,bank=[{source:'a'},{source:'b'},{source:'a'},{source:'c'}];
const cases=[
 [bank,[],{covered:3,withEpisode:0,n0:3}],
 [bank,[{source_id:'a'},{source_id:'a'},{source_id:'outside'}],{covered:3,withEpisode:1,n0:2}],
 [bank,[{source_id:'a'},{source_id:'b'},{source_id:'c'}],{covered:3,withEpisode:3,n0:0}],
 [[],[],null],[undefined,[],null],[bank,undefined,null],
 [bank,[{source_id:'outside'}],{covered:3,withEpisode:0,n0:3}],
 [[{source:''},{source:null},{source:'a'}],[{source_id:'a'}],{covered:1,withEpisode:1,n0:0}]
];for(const [b,q,expected] of cases)assert.deepEqual(c(b,q),expected);
console.log('NC_COVERAGE_PASS '+cases.length+' checks');