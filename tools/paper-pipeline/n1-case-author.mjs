// Scenario-based authoring helpers for original practice drafts.
// Authors supply all facts, alternatives and the correct interpretations.
// The helper uses varied connective scaffolding to assemble coherent contexts.
// These are practice drafts, not independent native-language calibration.
export function composeN1(n, theme, spec) {
  let skill="Vocabulary",mondai=1; const qs=[];
  const rows=s=>s.trim().split("\n").filter(Boolean).map(l=>l.split("|").map(x=>x.trim()));
  const add=(prompt,choices,why,extras={})=>qs.push({skill,mondai,context:"",prompt,choices,key:1,why,...extras});
  const target=(w,r,dim)=>({target:["word",w,r],dimension:dim});
  for(const [w,r,p,d1,d2,d3] of rows(spec.read))add(p,[r,d1,d2,d3],w+"の読みは「"+r+"」。",target(w,r,"reading"));
  mondai=2;
  for(const [w,r,p,d1,d2,d3,y] of rows(spec.blank))add(p,[w,d1,d2,d3],y,target(w,r,"meaning"));
  mondai=3;
  for(const [w,r,p,a,d1,d2,d3,y] of rows(spec.syn))add(p,[a,d1,d2,d3],y||w+"は「"+a+"」に近い。",target(w,r,"meaning"));
  mondai=4;
  for(const [w,r,a,d1,d2,d3,y] of rows(spec.use))add(w,[a,d1,d2,d3],y,target(w,r,"meaning"));
  skill="Grammar";mondai=1;
  for(const [t,p,a,d1,d2,d3,y] of rows(spec.grammar))add(p,[a,d1,d2,d3],y,{target:["grammar",t],dimension:"meaning"});
  mondai=2;for(const [p,t1,t2,t3,t4,end] of rows(spec.star))add(p+"＿＿ ＿＿ ★ ＿＿"+end,[t3,t1,t2,t4],"語順："+t1+t2+t3+t4+"。");
  mondai=3;rows(spec.gaps).forEach(([a,b,c,d,y],i)=>add("（"+"１２３４５"[i]+"）に入るのは？",[a,b,c,d],y,{context:spec.grammarText.trim()}));
  const question=(context,p,a,d,cue,tag="detail")=>add(p,[a,...d],"判断の根拠：「"+(Array.isArray(cue)?cue.join("」「"):cue)+"」。"+a,{context,cue,tags:[tag]});
  const group=(text,m)=>{
    mondai=m;
    for(const part of text.trim().split(/\n@@\n/)){
      const ls=part.trim().split("\n"),at=ls.findIndex(l=>l.startsWith("?")),context=ls.slice(0,at).join("\n");
      for(const [p,a,b,c,d,cue,tag] of rows(ls.slice(at).join("\n")))question(context,p.slice(1),a,[b,c,d],cue.includes("~")?cue.split("~"):cue,tag);
    }
  };
  skill="Reading";group(spec.short,1);
  // Medium: authored case with explicit role-specific facts. Each group has
  // three different questions; distractors are facts from different roles.
  mondai=2;
  for(const [intro,old,problem,change,result,limit,oldA,problemA,changeA,resultA] of rows(spec.medium)){
    const context=[intro,old,problem,change,result,limit].join("\n");
    question(context,"当初の取り組みにどのような問題があったか。",problemA,[oldA,changeA,resultA],problem.slice(0,75),"reason");
    question(context,"その問題を受けて、どのような対応が取られたか。",changeA,[problemA,resultA,oldA],change.slice(0,75),"detail");
    question(context,"取り組みの結果、どのようなことが分かったか。",resultA,[changeA,oldA,problemA],result.slice(0,75),"inference");
  }
  group(spec.long,3);group(spec.compare,4);group(spec.opinion,5);group(spec.info,6);
  skill="Listening";
  // Dialogue fact records: actual decision/reason, three credible alternatives,
  // an opening, an initial proposal, a counterpoint, a resolution, and a
  // follow-up. Both speakers contribute original facts; the answer options
  // represent competing actions or explanations in the actual scene.
  for(const [m,raw] of [[1,spec.task],[2,spec.point]]){
    mondai=m;
    for(const [p,opening,initial,counter,resolution,follow,a,b,c,d] of rows(raw)){
      const context=["男："+opening,"女："+initial,"男："+counter,"女："+resolution,"男："+follow].join("\n");
      question(context,p,a,[b,c,d],resolution.slice(0,75),m===1?"next":"reason");
    }
  }
  mondai=3;
  for(const [context,p,a,b,c,d,cue] of rows(spec.overview))question("女："+context,p,a,[b,c,d],cue,"main");
  mondai=4;
  for(const [context,a,b,c,y] of rows(spec.reply)) add("最もよい返事はどれですか。",[a,b,c],y||"発話の意図に応じた返答は「"+a+"」。",{context,cue:context.slice(2),tags:["response"]});
  group(spec.integrated,5);
  let seed=5839+n*19791;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};const shuffle=a=>{for(let i=a.length-1;i>0;i--){let j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  for(const k of [3,4]){const rows=qs.filter(q=>q.choices.length===k),keys=shuffle(rows.map((_,i)=>i%k));rows.forEach((q,i)=>{const a=q.choices[0],rest=shuffle(q.choices.slice(1));rest.splice(keys[i],0,a);q.choices=rest;q.key=keys[i]+1;});}
  return {id:"n1-set-"+n,level:"N1",theme,reviewStatus:"draft",questions:qs};
}
