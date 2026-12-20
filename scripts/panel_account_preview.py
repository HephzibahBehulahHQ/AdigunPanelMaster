"""Static-only rehearsal for loopback or one authenticated Cloud preview. The browser sends all account requests directly to staging."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import mimetypes
from pathlib import Path
import argparse,json,os,re,shutil
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
HOST='127.0.0.1'
PORT=4877
HOSTS={f'{HOST}:{PORT}'}
preview_host=os.environ.get('CODEX_PREVIEW_HOST','')
if preview_host:
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9.-]+[A-Za-z0-9]',preview_host):
        raise SystemExit('Expected one exact HTTP preview hostname')
    HOSTS.add(preview_host)
FILES=set(json.loads((ROOT/'release.json').read_text())['files'])
FILES.difference_update({'.nojekyll','CNAME','studio-worker.js'})
FILES.update('frontend/'+name for name in (
    'panel-account-client.mjs','panel-projects.mjs','panel-account-panel.mjs',
    'panel-account.css','panel-account.mjs'))
class StaticServer(ThreadingHTTPServer):
    def handle_error(self,request,client_address): pass

class Preview(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        if self.headers.get('Host') not in HOSTS:return self.send_error(403)
        path=urlsplit(self.path).path.lstrip('/') or 'index.html'
        if path not in FILES:
            return self.send_error(404)
        if path.endswith('/frame.js'):path='frontend/bridge/frame.js'
        file=(ROOT/path).resolve()
        if not file.is_relative_to(ROOT) or not file.is_file():return self.send_error(404)
        body=None
        if path=='index.html':
            body=file.read_text().replace('<meta name="studio-package" content="1">','').replace('</body>','<link rel="stylesheet" href="/frontend/panel-account.css"><script type="module" src="/frontend/panel-account.mjs"></script></body>').encode()
            if urlsplit(self.path).query=='account':
                body=body.replace(b'</body>',b"""<script type="module">
                const show=()=>{
                  const account=document.querySelector('#studio:not([inert]) #account[data-member]');
                  if(document.querySelector('#pm-account[open]'))return;
                  if(account){account.click();return}
                  setTimeout(show,200);
                };
                show();
                </script></body>""")
        elif path=='frontend/panel-account-client.mjs':
            body=file.read_text().replace('adigunpanelmaster-accounts\'','adigunpanelmaster-accounts-stage\'').encode()
        self.send_response(200)
        self.send_header('Content-Type',mimetypes.guess_type(path)[0] or 'application/octet-stream')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(body) if body else file.stat().st_size))
        self.end_headers()
        if body:self.wfile.write(body)
        else:
            with file.open('rb') as f:shutil.copyfileobj(f,self.wfile)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--cloud',action='store_true')
    bind='0.0.0.0' if parser.parse_args().cloud else HOST
    StaticServer((bind,PORT),Preview).serve_forever()
