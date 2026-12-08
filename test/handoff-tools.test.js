import test from "node:test";
import assert from "node:assert/strict";
import {sourcePacket} from "../tools/private-paper-sources.mjs";
import {calibratedProblems, measureLevel} from "../tools/level-hardness.mjs";
test("private source packets do not pretend to be papers and remove accepted distractors", () => {
  const args = {level:"N5",number:1,reading:{level:"N5",texts:[{id:"a",level:"N5",source:"Synthetic",text:"本を読みます。"}]},bunpro:{level:"N5",points:[{order:1,title:"です",sentences:[{ja:"本です。",gap:"本（　）。",answer:"です",also:[{text:"だ"}],wrong:[{text:"だ"},{text:"です"},{text:"ます"}]}]}]},tatoeba:{level:"N5",words:{"本":["本を読みます。","I read a book."]}}};
  const packet=sourcePacket(args);
  assert.equal(packet.status,"source-packet-only");
  assert.equal(packet.questions,undefined);
  assert.deepEqual(packet.grammar[0].wrong,[{text:"ます"}]);
  assert.throws(()=>sourcePacket({...args,reading:{level:"N4",texts:[]}}),/mismatch/);
  assert.throws(()=>sourcePacket({...args,tatoeba:{level:"N5",words:{}}}),/Missing usable/);
  assert.deepEqual(sourcePacket(args),packet);
});
test("hardness diagnostics require real same-level references and catch short contexts", () => {
  const q = {skill:"Reading",mondai:4,prompt:"何ですか。",context:"本を読みます。明日も読みます。",choices:["本","車","犬","家"],key:1};
  const refs=[2012,2018].map(year=>({level:"N5",id:"n5-official-"+year,questions:[q]}));
  const draft={level:"N5",id:"n5-set-1",questions:[{...q,context:"本。"}]};
  assert.ok(calibratedProblems(draft,refs).some(p=>p.includes("context")));
  assert.deepEqual(calibratedProblems({...draft,questions:[q]},refs),[]);
  assert.throws(()=>calibratedProblems(draft,[refs[0]]),/Both/);
  assert.equal(measureLevel({questions:[]}).longest,null);
});
