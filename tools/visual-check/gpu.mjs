// Test actual shader sources independently of the Pixi renderer and its fallback logic.
export async function probePrograms(programs) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=32
  const gl=canvas.getContext('webgl2',{premultipliedAlpha:false})
  if(!gl) throw Error('WebGL2 unavailable')
  const shader=(type,src)=>{
    const s=gl.createShader(type)
    gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    return s
  }
  const data=new Uint8Array(32*32*4)
  for(let y=8;y<24;y++) for(let x=8;x<24;x++) data.set([105,160,110,255],4*(y*32+x))
  const tex=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,32,32,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW)
  const adapter=await navigator.gpu?.requestAdapter()
  const device=await adapter?.requestDevice()
  const results=[]
  for(const {pass,vertex,gl:fragment,gpu} of programs) {
    const p=gl.createProgram()
    gl.attachShader(p,shader(gl.VERTEX_SHADER,vertex))
    gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fragment))
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
    gl.useProgram(p)
    const loc=gl.getAttribLocation(p,'aPosition')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
    const set=(name,...v)=>gl.uniform4f(gl.getUniformLocation(p,name),...v)
    set('uOutputTexture',32,32,1,0)
    set('uOutputFrame',0,0,32,32)
    set('uInputSize',32,32,1/32,1/32)
    set('uInputClamp',.5/32,.5/32,31.5/32,31.5/32)
    set('uLight',.2,.3,.55,1)
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    const out=new Uint8Array(data.length)
    gl.readPixels(0,0,32,32,gl.RGBA,gl.UNSIGNED_BYTE,out)
    const changed=out.reduce((n,x,i)=>n+Number(x!==data[i]),0)
    if(!changed || !out.some(Boolean) || gl.getError()!==gl.NO_ERROR) throw Error(pass+' failed')
    let wgsl='no adapter'
    if(device) {
      const module=device.createShaderModule({code:gpu})
      const info=await module.getCompilationInfo()
      const errors=info.messages.filter(m=>m.type==='error')
      if(errors.length) throw Error(pass+' '+errors.map(m=>m.message+' at '+m.lineNum).join('\n'))
      await device.createRenderPipelineAsync({layout:'auto',
        vertex:{module,entryPoint:'mainVertex',buffers:[{arrayStride:8,attributes:[{format:'float32x2',offset:0,shaderLocation:0}]}]},
        fragment:{module,entryPoint:'mainFragment',targets:[{format:'rgba8unorm'}]}})
      wgsl='pipeline compiled'
    }
    results.push({pass,glChangedChannels:changed,wgsl})
  }
  device?.destroy()
  return {renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
    adapter:adapter ? (adapter.info?.description || adapter.info?.vendor || 'available'):null,results}
}
