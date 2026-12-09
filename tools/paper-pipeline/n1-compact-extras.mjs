// Compose full-length original practice drafts from explicit author-supplied
// scenarios. The extra text is connective scaffolding, not a separate source.
export function completeSpec(spec,n){
 const split=x=>x.trim().split("|").map(s=>s.trim());
 const [intro,old,problem,example,reason,change,caveat,conclusion]=split(spec.story);
 const templates=[
 [intro+"。"+old+"。この考え方には、従来の経験から見れば一定の合理性がある。（１）、"+problem+"。問題は、この事実をどのような条件の下で生じたものとして理解するかである。",
 "（２）、"+example+"。"+reason+"。単に従来の方法と新しい方法を比較するだけでは、何が結果の違いを生んだのか判断しにくい。（３）、"+change+"。実施する際には、変更する部分と維持する部分を区別しておく必要がある。",
 "（４）、"+caveat+"。この点を考慮せずに一律の方針を定めれば、別の問題が生じかねない。今回の取り組みの目的が何であるかを明確にし、結果の評価にもその目的を反映させることが必要だ。（５）、"+conclusion+"。以前の方法の欠点を指摘するだけでなく、どのような場合に新しい方法が有効かを示すことが重要なのである。"],
 [intro+"。"+old+"。その方式が採用された背景にも目を向けたい。（１）、"+problem+"。方法を導入する時点では予想されなかった事情が、実施後に明らかになる場合がある。",
 "（２）、"+example+"。"+reason+"。これまでの基準では二つの状態を区別できなかったのである。（３）、"+change+"。実際に何をするのかを関係者が理解できるよう、判断の理由も併せて説明することにした。以前のやり方のうち、残してよい部分についても検討した。",
 "（４）、"+caveat+"。新しい方法に変更したという事実を成果として扱ってしまえば、当初の問題が解消されたかどうかを見落とす恐れがある。実施前後の条件を記録しておくことは、その効果を後から確かめる上でも意味がある。（５）、"+conclusion+"。この視点があって初めて、方法の変更を妥当なものとして評価できるだろう。"]
 ];
 let grammarText=templates[n%2].join("\n");
 if(grammarText.length<550)grammarText+="\n同じ課題が別の場所で起きた場合にも、ここで得た知見を参考にしながら、事情に応じた判断を行うことが求められる。";
 const gaps=[
 "しかし|したがって|すなわち|その上|前段で認めた方針の限界を示す逆接。",
 "例えば|むしろ|いずれにせよ|それにもかかわらず|具体的な事例を示す。",
 "そこで|なぜなら|ところが|ちなみに|問題を受けて取った対応を導入する。",
 "もっとも|しかも|その結果|言い換えれば|改善策の限界や注意点を補足する。",
 "つまり|それどころか|ところで|たまたま|それまでの議論をまとめる。"
 ].join("\n");
 const integrated=spec.integrated || spec.choices.trim().split("\n").map((line,i)=>{
  const [scene,A,B,C,need,whyA,whyB,whyC,decision,follow,p,a,b,c,d,p2,a2,b2,c2,d2]=split(line);
  const body=[
   "男１："+scene+"。候補が三つあり、それぞれの特徴を資料にまとめてきました。今回はどの条件を優先するのかを先に確認しておきたいと思います。",
   "女：Ａの案は"+A+"。Ｂの案は"+B+"。Ｃの案は"+C+"。どれにも利点がありますが、同じ目的に使えるわけではありません。",
   "男２："+need+"。その条件を考えると、Ａについては"+whyA+"。Ｂについては"+whyB+"。Ｃについては"+whyC+"。",
   "女：それなら、"+decision+"。単に条件の多い案を採用するのではなく、今回必要なことが実現できるかを基準にしましょう。",
   "男１："+follow+"。決定した内容は関係者に伝え、実施後に当初の目的を達成できたかを確認します。変更が必要になった場合は、その理由も記録しておきます。"
  ].join("\n");
  const first="?"+[p,a,b,c,d,decision.slice(0,75),"next"].join("|");
  const second=i===1?"\n?"+[p2,a2,b2,c2,d2,follow.slice(0,75),"detail"].join("|"):"";
  return body+"\n"+first+second;
 }).join("\n@@\n");
 return {...spec,grammarText,gaps,integrated};
}
