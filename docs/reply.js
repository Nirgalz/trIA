// Extract the final map payload before rendering any assistant text.
export function splitReply(answer) {
  const fences = [...answer.matchAll(/^```json[ \t]*\r?$/gim)];
  const last = fences.at(-1);
  if (last) {
    const tail = answer.slice(last.index+last[0].length).trim();
    return {text:answer.slice(0,last.index).trimEnd(),json:tail.replace(/\s*```\s*$/,'')};
  }
  const trimmed=answer.trim();
  if (trimmed.startsWith('{') && trimmed.includes('"schemaVersion"')) return {text:'',json:trimmed};
  return {text:answer,json:null};
}
