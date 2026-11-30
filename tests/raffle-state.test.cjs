const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fromMeta}=require('../js/themes/Black_Friday.js');
const participants=n=>Array.from({length:n},(_,i)=>({name:`Agent ${i}`,cert:`CERT-${i}`}));
const state=(number,count,meta=[])=>fromMeta(new Map(meta),participants(count),number);
for(const [number,start,end,size] of [[9,41,45,5],[10,46,50,5],[11,51,54,4],[12,55,58,4],[13,59,62,4],[14,63,66,4],[15,67,70,4]]) {
  test(`raffle ${number} keeps numbered positions ${start}–${end}`,()=>{
    const d=state(number,size);
    assert.equal(d.startSale,start);assert.equal(d.endSale,end);assert.equal(d.groupSize,size);
    assert.equal(d.ready,true);assert.equal(d.completed,false);assert.equal(d.state,'READY');
    assert.equal(d.prizeType,number<=10?'CASH':'SNACKS');
  });
}
test('three snack participants are in progress, four ready, neither completes',()=>{
  assert.equal(state(11,3).state,'IN_PROGRESS');assert.equal(state(11,4).state,'READY');
  assert.equal(state(11,4).completed,false);
});
test('explicit completion suppresses READY without advancing raffle number',()=>{
  const d=state(10,5,[['RAFFLE_COMPLETED',true],['RAFFLE_READY',false]]);
  assert.equal(d.state,'COMPLETED');assert.equal(d.ready,false);assert.equal(d.endSale,50);
});
test('explicit presentation metadata is validated against active CURRENT',()=>{
  assert.equal(state(11,4,[['RAFFLE_GROUP_SIZE',4],['RAFFLE_PRIZE_TYPE','SNACKS'],['RAFFLE_PARTICIPANT_COUNT',4],['RAFFLE_READY','TRUE'],['RAFFLE_START_SALE',51],['RAFFLE_END_SALE',54]]).state,'READY');
  for(const field of [['RAFFLE_GROUP_SIZE',5],['RAFFLE_PRIZE_TYPE','CASH'],['RAFFLE_PARTICIPANT_COUNT',3],['RAFFLE_READY',false],['RAFFLE_START_SALE',52]])assert.throws(()=>state(11,4,[field]));
});
test('completed state is source-controlled and contradictory states are rejected',()=>{
  assert.equal(state(11,4,[['RAFFLE_STATE','COMPLETED']]).ready,false);
  assert.throws(()=>state(11,3,[['RAFFLE_STATE','READY']]));
  assert.throws(()=>state(11,4,[['RAFFLE_STATE','COMPLETED'],['RAFFLE_COMPLETED',false]]));
});
test('wrong-sized or incomplete CURRENT records fail instead of padding/truncating',()=>{
  assert.throws(()=>state(11,5));
  assert.throws(()=>fromMeta(new Map(),[{name:'Agent',cert:''}],11));
  // Do not deduplicate or rearrange the sheet's numbered positions.
  assert.equal(fromMeta(new Map(),[{name:'A',cert:'C'},{name:'B',cert:'C'}],11).participantCount,2);
});
