// Converts author-written original practice material to the N1 paper schema.
// Each row contains the correct choice first. The answer positions are
// balanced and shuffled separately for three- and four-choice questions.
// No source is reused or fetched from private datasets.
export function authorN1(n, theme, spec) {
  const questions = [], rows = text => text.trim().split("\n").filter(s=>s.trim()).map(s=>s.split("|").map(s=>s.trim()));
  let skill="Vocabulary",mondai=1;
  const add=(prompt,choices,why,extra={})=>questions.push({skill,mondai,context:"",prompt,choices,key:1,why,...extra});
  for(const [word,reading,prompt,d1,d2,d3,why] of rows(spec.read)) add(prompt,[reading,d1,d2,d3],why||word+" is read "+reading+".",{target:["word",word,reading],dimension:"reading"});
  mondai=2;
  for(const [word,reading,prompt,d1,d2,d3,why] of rows(spec.blank)) add(prompt,[word,d1,d2,d3],why,{target:["word",word,reading],dimension:"meaning"});
  mondai=3;
  for(const [word,reading,prompt,right,d1,d2,d3,why] of rows(spec.syn)) add(prompt,[right,d1,d2,d3],why,{target:["word",word,reading],dimension:"meaning"});
  mondai=4;
  for(const [word,reading,right,d1,d2,d3,why] of rows(spec.use)) add(word,[right,d1,d2,d3],why,{target:["word",word,reading],dimension:"meaning"});
  skill="Grammar";mondai=1;
  for(const [target,prompt,right,d1,d2,d3,why] of rows(spec.grammar)) add(prompt,[right,d1,d2,d3],why,{target:["grammar",target],dimension:"meaning"});
  mondai=2;
  for(const [start,t1,t2,t3,t4,end] of rows(spec.star)) add(start+"＿＿ ＿＿ ★ ＿＿"+end,[t3,t1,t2,t4],"正しい語順："+t1+t2+t3+t4+"。★は「"+t3+"」。");
  mondai=3;
  rows(spec.gaps).forEach(([right,d1,d2,d3,why],i)=>add("（"+"１２３４５"[i]+"）に入るのは？",[right,d1,d2,d3],why,{context:spec.grammarText.trim()}));
  const groups=(raw,m)=>{
    mondai=m;
    for(const part of raw.trim().split(/\n@@\n/)){
      const lines=part.trim().split("\n"), at=lines.findIndex(l=>l.startsWith("?"));
      if(at<0)throw Error("Missing questions in "+part.slice(0,40));
      const context=lines.slice(0,at).join("\n");
      for(const [p,right,d1,d2,d3,cues,tag,why] of rows(lines.slice(at).join("\n"))){
        const cue=cues.split("~");add(p.slice(1),[right,d1,d2,d3],why||"判断の根拠：「"+cue.join("」「")+"」。この内容に合うのは「"+right+"」。",{context,cue:cue.length===1?cue[0]:cue,tags:[tag||"detail"]});
      }
    }
  };
  skill="Reading";
  [spec.short,spec.medium,spec.long,spec.compare,spec.opinion,spec.info].forEach((raw,i)=>groups(raw,i+1));
  skill="Listening";
  [spec.task,spec.point,spec.overview].forEach((raw,i)=>groups(raw,i+1));
  mondai=4;
  for(const [context,right,d1,d2,why] of rows(spec.reply)) add("最もよい返事はどれですか。",[right,d1,d2],why,{context,cue:context.slice(2),tags:["response"]});
  groups(spec.integrated,5);
  let seed=14791+n*19937;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  for(const size of [3,4]){const qs=questions.filter(q=>q.choices.length===size),bag=shuffle(qs.map((_,i)=>i%size));qs.forEach((q,i)=>{const correct=q.choices[0],choices=shuffle(q.choices.slice(1));choices.splice(bag[i],0,correct);q.choices=choices;q.key=bag[i]+1;});}
  return {id:"n1-set-"+n,level:"N1",theme,reviewStatus:"draft",questions};
}
