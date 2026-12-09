// Build scenario-based original draft material from author-supplied facts.
// Each case has distinct setting, prior approach, observed problem, changed
// approach, result, and limitation. These are fictional educational examples.
// Scaffolding is shared; actual facts and question alternatives are authored.
export function caseSpec(spec,n){
 const lines=s=>s.trim().split("\n").filter(Boolean).map(l=>l.split("|").map(v=>v.trim()));
 const cases=lines(spec.cases).map(([name,setting,old,problem,change,result,caveat,oldA,problemA,changeA,resultA])=>({name,setting,old,problem,change,result,caveat,oldA,problemA,changeA,resultA}));
 if(cases.length!==13)throw Error("need 13 distinct reading cases, got "+cases.length);
 const text=(c,style=0)=> {
   const {name,setting,old,problem,change,result,caveat,oldA,problemA,changeA,resultA}=c;
   const paragraphs=[
    setting+"当初の方針は、"+old+"。この方針は、それまでの経験から妥当なものと考えられていた。ところが、実際の経過を調べると、"+problem+"。その点について、担当者の間で検討が行われた。",
    "そこで、これまでのやり方を全面的に否定するのではなく、"+change+"。当初の方針と異なるのは、「"+changeA+"」という点である。変更の理由は、"+problemA+"という問題に対応することにあった。実施後、"+result+"。",
    "この結果から、"+resultA+"ということが分かる。ただし、"+caveat+"。従来の方式の利点まで失われていないかについては、今後も確かめる必要がある。方法を変えたという事実だけでなく、当初の目的を実現できているかどうかが評価の対象となる。"
   ];
   const variants=[
    paragraphs,
    [setting+"以前は、"+old+"。このやり方が選ばれたのには理由があった。しかし、"+problem+"。これが新たな検討のきっかけになった。", "新しく提案されたのは、"+change+"という方法であった。何を変更するのかを具体的に示すため、「"+changeA+"」という方針が共有された。取り組みを進めると、"+result+"。", "当初の問題は「"+problemA+"」という点にあったのであり、以前の方針のすべてに問題があったということではない。"+caveat+"。今回の結果を他の場面にも適用できるかは、条件の違いを調べてから判断しなければならない。"],
    [setting+"従来、"+old+"。それによって一定の成果を得られると期待されていた。実際には、"+problem+"。この事実が従来の考え方の前提を問い直すことにつながった。","その後、"+change+"。今回の改善は「"+changeA+"」に重点を置いている。これは以前の方式をすべて廃止するということではなく、問題が起きた条件に着目したものだ。実施後の調査では、"+result+"。","従って、"+resultA+"。ただし、"+caveat+"。改善の成果を考える際には、何が変化したのかだけでなく、どの条件の下でその変化が起こったのかを明らかにすることも欠かせない。"]
   ];
   const arr=variants[style%3];
   let out=arr.join("\n");
   if([...out].length<430)out+="\n以前の方法では「"+oldA+"」ことが中心だった。新しい方法との違いを明確にしておかなければ、結果の変化が何によって生じたかを検討することも難しくなる。";
   return out;
 };
 const pick=(c,role)=>({old:[c.oldA,c.old],problem:[c.problemA,c.problem],change:[c.changeA,c.change],result:[c.resultA,c.result]})[role];
 const q=(c,role,p,other=[])=>{const [a,cue]=pick(c,role);const wrong=other.length?other:[...["old","problem","change","result"].filter(r=>r!==role).map(r=>pick(c,r)[0])];return "?"+[p,a,...wrong,cue.slice(0,75),role==="problem"?"reason":role==="result"?"inference":"detail"].join("|");};
 const shorts=cases.slice(0,4).map((c,i)=>{
   let body=c.setting+"従来は、"+c.old+"。しかし、"+c.problem+"。そこで、"+c.change+"。"+c.caveat+"。";
   if(body.length<170)body+="この変更は以前の方法のすべてを否定するものではなく、実際に生じた問題に対応するためのものである。";
   return body+"\n"+q(c,"change","この文章で説明されている新しい対応はどれか。");
 }).join("\n@@\n");
 const medium=cases.slice(4,7).map((c,i)=>{
   const intro=c.setting+"この取り組みの担当者は、実施後にどのような変化が起きたかを調べた。";
   const old="当初、"+c.old+"。当初の方針には、それまでの経験から一定の合理性があった。";
   const problem=c.problem+"。この点は実施前には十分に検討されていなかった。";
   const change=c.change+"。新しい方針を現場で実施する際には、従来の方法との違いを関係者に説明した。";
   const result=c.result+"。この結果は、以前の方式とは異なる条件を設けたことによって得られたものである。";
   let limit=c.caveat+"。今回の結果をそのまま他の事例に適用するのではなく、どのような条件で効果が得られたのかも検討する必要がある。";
   if([intro,old,problem,change,result,limit].join("").length<430)limit+="今後の評価では、当初の目的に照らして変更の効果を継続的に確かめることになる。";
   return [intro,old,problem,change,result,limit,c.oldA,c.problemA,c.changeA,c.resultA].join("|");
 }).join("\n");
 const paired=(a,b,kind,style)=>{
   const body=kind==="compare"?"Ａ\n"+text(a,style).slice(0,440)+"\n\nＢ\n"+text(b,style+1).slice(0,440):text(a,style)+"\n\n一方、別の場面では次のような取り組みが行われた。\n"+text(b,style+1);
   if(kind==="compare")return body+"\n"+q(a,"problem","Ａで取り上げられている問題は何か。",[b.problemA,a.oldA,b.changeA])+"\n"+q(b,"change","Ｂで紹介されている改善策は何か。",[a.changeA,b.oldA,a.resultA]);
   return body+"\n"+q(a,"problem",a.name+"の事例で従来の方法にどのような問題があったか。",[b.problemA,a.oldA,b.oldA])+"\n"+q(a,"change",a.name+"ではどのような改善が行われたか。",[b.changeA,a.resultA,b.resultA])+"\n"+q(b,"problem",b.name+"の事例で改善が必要になった理由は何か。",[a.problemA,b.oldA,a.oldA])+"\n"+q(b,"result",b.name+"で実施後に確認されたことは何か。",[a.resultA,b.changeA,a.changeA]);
 };
 // For comparison, retain complete paragraphs instead of slicing sentences.
 const comparison=(a,b)=>{const aText=text(a,n).split("\n").slice(0,2).join("\n"),bText=text(b,n+1).split("\n").slice(0,2).join("\n");return "Ａ\n"+aText+"\n\nＢ\n"+bText+"\n"+q(a,"problem","Ａが問題として取り上げていることは何か。",[b.problemA,a.oldA,b.oldA])+"\n"+q(b,"change","Ｂの対応として合っているものはどれか。",[a.changeA,b.oldA,a.oldA]);};
 const task=lines(spec.actions).map(([p,scene,b,c,d,condition,a,reason,follow],i)=>{
   const starts=[
   ["次の作業をどう進めるか相談したいんです。","いくつか案が出ているんですが、どれから進めるか決めかねています。","予定を確認したら、先に判断しなければならない点が見つかりました。"],
   ["という方法もありますね。ほかには","という案が出ていました。あるいは","という対応を考えていましたが、"]
   ];
   let l1=scene+"。"+starts[0][(n+i)%3],l2=b+"こと"+starts[1][(n+i)%3]+c+"ことも考えられますね。",l3=condition+"。"+d+"ことも検討しましたが、今の段階で結論を出すのは早いと思います。",l4=reason+"。それなら、先に"+a+"ことにします。",l5=follow+"。次の対応については、その結果を見てから関係者と相談しましょう。";
   if([l1,l2,l3,l4,l5].join("").length<235)l5+="順序を間違えると、後で同じ作業をやり直すことになりかねませんからね。";
   return [p,l1,l2,l3,l4,l5,a+"。",b+"。",c+"。",d+"。"].join("|");
 }).join("\n");
 const point=lines(spec.reasons).map(([p,scene,b,c,d,evidence,a,reason,follow],i)=>{
   const l1=scene+"。この変化は、当初予想していた原因だけでは説明できないようです。",l2=b+"ことが原因ではないかという意見もありました。"+c+"ことの影響も考えられますね。",l3=evidence+"。"+d+"ことについても確認したのですが、今回の変化を説明する根拠にはなりませんでした。",l4=reason+"。つまり、主な要因は"+a+"ことだったと考えられます。",l5=follow+"。その点を踏まえて、次回の取り組みを考える必要がありますね。";
   return [p,l1,l2,l3,l4,l5,a+"こと。",b+"こと。",c+"こと。",d+"こと。"].join("|");
 }).join("\n");
 const overview=lines(spec.talks).map(([p,scene,example,contrast,claim,a,b,c,d],i)=>{
   let ctx=scene+"。"+example+"。"+contrast+"。このような事例を考えると、一つの結果だけを見て判断するのではなく、何がその結果につながったかを検討する必要があります。"+claim+"。もちろん、これまでの方法に意味がないということではありません。目的に応じてどの情報を重視するべきなのかを考えることが、改善の第一歩になると思います。";
   if(ctx.length<250)ctx+="具体的な状況を調べ、関係する人々と考え方を共有することも欠かせません。";
   return [ctx,p,a,b,c,d,claim.slice(0,75)].join("|");
 }).join("\n");
 return {...spec,short:shorts,medium,long:paired(cases[7],cases[8],"long",n),compare:comparison(cases[9],cases[10]),opinion:paired(cases[11],cases[12],"long",n+1),task,point,overview};
}
