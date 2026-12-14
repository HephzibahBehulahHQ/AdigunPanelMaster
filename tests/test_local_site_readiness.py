"""Real loopback HTTP readiness: refusal/503/stale receipts never count as ready."""
import json,threading,unittest,urllib.request
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from unittest.mock import patch
from scripts.wait_for_local_site import wait
SOURCE='a'*40
class ReadinessTests(unittest.TestCase):
 def server(self,responses):
  class Handler(BaseHTTPRequestHandler):
   calls=0
   def do_GET(self):
    row=responses[min(type(self).calls,len(responses)-1)];type(self).calls+=1
    code,body=row;self.send_response(code);self.end_headers();self.wfile.write(json.dumps(body).encode())
   def log_message(self,*a):pass
  server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();self.addCleanup(server.server_close);self.addCleanup(server.shutdown);return 'http://127.0.0.1:'+str(server.server_port)+'/release.json',Handler
 def test_refused_unready_and_stale_then_exact_real_server(self):
  correct={'source_commit':SOURCE,'native_build':{'source_commit':SOURCE}}
  url,handler=self.server([(503,{}),(200,{'source_commit':'b'*40}),(200,correct)])
  real=urllib.request.urlopen;first=True
  def sometimes_refused(*args,**kwargs):
   nonlocal first
   if first:first=False;raise ConnectionRefusedError('Server not bound yet')
   return real(*args,**kwargs)
  with patch('scripts.wait_for_local_site.urllib.request.urlopen',side_effect=sometimes_refused):self.assertEqual(wait(url,SOURCE,timeout=2,poll=.02),correct)
  self.assertEqual(handler.calls,3)
 def test_wrong_native_source_times_out(self):
  url,_=self.server([(200,{'source_commit':SOURCE,'native_build':{'source_commit':'b'*40}})])
  with self.assertRaisesRegex(RuntimeError,'within budget'):wait(url,SOURCE,timeout=.1,poll=.02)
 def test_remote_or_malformed_target_refused(self):
  for url in ['https://example.com/release.json','http://localhost/release.json','http://127.0.0.1/secrets','http://user:pass@127.0.0.1/release.json','http://127.0.0.1/release.json?x=1']:
   with self.assertRaises(ValueError):wait(url,SOURCE)
  with self.assertRaises(ValueError):wait('http://127.0.0.1/release.json','wrong')
