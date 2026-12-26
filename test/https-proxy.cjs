// Disposable TLS reverse proxy. No test request reaches a real external service.
const https=require('node:https'),http=require('node:http')
const fs=require('node:fs/promises'),path=require('node:path')
const {execFileSync}=require('node:child_process')
exports.createProxy=async (backendPort,dir)=>{
  const key=path.join(dir,'fixture-proxy.key'),cert=path.join(dir,'fixture-proxy.pem')
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1',
    '-keyout',key,'-out',cert,'-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{stdio:'ignore'})
  const certificate=await fs.readFile(cert)
  const server=https.createServer({key:await fs.readFile(key),cert:certificate},(req,res)=>{
    const headers={...req.headers,'x-forwarded-host':'hostile.example.invalid','x-forwarded-proto':'http',
      'x-forwarded-port':'9999','forwarded':'host=hostile.example.invalid;proto=http;for=203.0.113.1'}
    // Preserve the actual public Host, while deliberately injecting misleading proxy headers.
    const upstream=http.request({hostname:'127.0.0.1',port:backendPort,path:req.url,method:req.method,headers},response=>{
      res.writeHead(response.statusCode,response.headers);response.pipe(res)
    })
    upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end('fixture upstream unavailable')})
    req.pipe(upstream)
  })
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
  return {origin:'https://127.0.0.1:'+server.address().port, certificate, close:()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve)})}
}
