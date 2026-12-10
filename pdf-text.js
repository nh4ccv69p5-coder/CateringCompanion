(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCPdfText=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  function lines(items){
    const output=[],current=[];
    let baseline=null,height=0;
    function flush(){
      if(current.length)output.push(current.join(" "));
      current.length=0;baseline=null;height=0;
    }
    for(const item of items||[]){
      const value=typeof item?.str==="string"?item.str.trim():"";
      const y=item?.transform?.[5];
      const nextHeight=Number(item?.height)||0;
      if(value&&Number.isFinite(y)&&baseline!==null&&Math.abs(y-baseline)>Math.max(height,nextHeight,2)*.65)flush();
      if(value){
        current.push(value);
        if(Number.isFinite(y)&&baseline===null)baseline=y;
        height=Math.max(height,nextHeight);
      }
      if(item?.hasEOL)flush();
    }
    flush();
    return output.join("\n");
  }
  return {lines};
});
