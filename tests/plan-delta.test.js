const assert=require("node:assert/strict");
const test=require("node:test");
const {compareRows}=require("../plan-delta.js");

const row=(id,label,unit,amount)=>({id,label,unit,amount});

test("shows full batches in the 80-to-85-pax before/after plan",()=>{
  assert.deepEqual(compareRows(
    [row("dessert","Crème brûlée","stk",80),row("sahne","Sahne","l",8)],
    [row("dessert","Crème brûlée","stk",100),row("sahne","Sahne","l",10)]
  ),[
    {id:"dessert",label:"Crème brûlée",unit:"stk",before:80,after:100,delta:20},
    {id:"sahne",label:"Sahne",unit:"l",before:8,after:10,delta:2}
  ]);
});

test("omits unchanged, invalid and effectively zero rows",()=>{
  assert.deepEqual(compareRows(
    [row("a","A","kg",0.1+0.2),row("b","B","kg",10)],
    [row("a","A","kg",0.3),row("b","B","kg",10),row("c","C","kg",1e-12),row("d","D","kg",NaN)]
  ),[]);
});

test("retains added and removed rows and sorts German labels naturally",()=>{
  assert.deepEqual(compareRows(
    [row("old","Äpfel 10","kg",2)],
    [row("new","Äpfel 2","kg",1)]
  ),[
    {id:"new",label:"Äpfel 2",unit:"kg",before:0,after:1,delta:1},
    {id:"old",label:"Äpfel 10",unit:"kg",before:2,after:0,delta:-2}
  ]);
});

test("does not compare incompatible units sharing an ID",()=>{
  assert.deepEqual(compareRows([row("x","Fond","kg",1)],[row("x","Fond","l",3)]),[
    {id:"x",label:"Fond",unit:"kg",before:1,after:0,delta:-1},
    {id:"x",label:"Fond",unit:"l",before:0,after:3,delta:3}
  ]);
});

test("preserves meaningful fractional changes without floating-point tails",()=>{
  assert.deepEqual(compareRows([row("x","Butter","kg",0.3)],[row("x","Butter","kg",0.6+0.1)]),[
    {id:"x",label:"Butter",unit:"kg",before:0.3,after:0.7,delta:0.4}
  ]);
});
