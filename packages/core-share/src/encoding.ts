// Browsers resolve the current app directory, including any project prefix.
// Explicit origins keep the original /<theme>/ contract for existing callers.
export function shareDirectory(theme:string,origin?:string) {
  return origin === undefined ? new URL('./',document.baseURI) : new URL('/'+theme+'/',origin)
}

export function base64url(data:Uint8Array):string {
  // A full collection can exceed the engine's argument limit.
  let binary = ''
  for (let i = 0; i < data.length; i += 16384)
    binary += String.fromCharCode(...data.subarray(i, i + 16384))
  return btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}

export function fromBase64url(payload:string):Uint8Array {
  const binary = atob(payload.replaceAll('-','+').replaceAll('_','/'))
  const packed = Uint8Array.from(binary,c=>c.charCodeAt(0))
  if (base64url(packed) !== payload) throw new Error('口令编码损坏')
  return packed
}
