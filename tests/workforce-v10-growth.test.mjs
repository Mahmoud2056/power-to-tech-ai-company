import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decideOrganicGrowth} from '../functions/_workforce-v10-growth.js';
const facts=(extra={})=>({verified:true,counts:{ownedPublications:1,netOptIns:10,demoRequests:2,heldDemos:0,settledPiastres:50000,refundedPiastres:20000,trackedVisits:10,openInbound:0,...extra}});
test('never converts unverified or missing counts into zeros or adds sales promises',()=>{
 const bad=decideOrganicGrowth({today:{counts:facts().counts},daysElapsed:1});
 assert.equal(bad.current.netOptIns,null);assert.equal(bad.needed.paidPiastres,null);
 assert.equal(bad.next.action,'restore_measurement');assert.equal(bad.externalAction,false);
});
test('counts cash after verified refunds, not content or demo volume',()=>{
 const x=decideOrganicGrowth({today:facts({refundedPiastres:90000}),prior:facts(),daysElapsed:30});
 assert.equal(x.current.netPaidPiastres,-40000);assert.equal(x.delta.netPaidPiastres,-70000);
 assert.equal(x.needed.paidPiastres,1040000);assert.equal(x.targets.netPaidPiastres,1000000);
 assert.equal(x.targets.optInsByToday,1000);assert.equal(x.needed.optIns,990);
});
test('prioritizes an existing inbound request, then the actual funnel bottleneck',()=>{
 assert.equal(decideOrganicGrowth({today:facts({openInbound:1}),prior:facts()}).next.action,'triage_eligible_inbound');
 assert.equal(decideOrganicGrowth({today:facts({demoRequests:4}),prior:facts()}).next.action,'fix_demo_handoff');
 assert.equal(decideOrganicGrowth({today:facts({trackedVisits:30}),prior:facts()}).next.action,'test_demo_cta');
 assert.equal(decideOrganicGrowth({today:facts({heldDemos:1}),prior:facts()}).next.action,'review_demo_to_paid');
});
test('verified aged inbound gets priority without laundering unknown targets into zeros',()=>{
 const x=decideOrganicGrowth({today:{verified:true,counts:{openInbound:3}}});
 assert.equal(x.next.action,'triage_eligible_inbound');assert.equal(x.current.netOptIns,null);
 assert.equal(x.current.netPaidPiastres,null);assert.equal(x.current.demoRequests,null);
});
