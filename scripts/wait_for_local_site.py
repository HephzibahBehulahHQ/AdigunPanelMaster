"""Bounded readiness gate for the actual loopback candidate and exact source."""
import argparse,http.client,json,re,time,urllib.error,urllib.parse,urllib.request

def wait(url,source,timeout=20,poll=.1):
 parsed=urllib.parse.urlsplit(url)
 if parsed.scheme!='http' or parsed.hostname!='127.0.0.1' or parsed.username or parsed.password or parsed.path!='/release.json' or parsed.query or parsed.fragment:raise ValueError('Only the loopback release receipt is permitted')
 if not re.fullmatch('[0-9a-f]{40}',source) or not .1<=timeout<=30 or not .02<=poll<=1:raise ValueError('Invalid source or readiness budget')
 deadline=time.monotonic()+timeout;last='not started'
 while time.monotonic()<deadline:
  try:
   with urllib.request.urlopen(url,timeout=min(1,max(.02,deadline-time.monotonic()))) as response:
    raw=response.read(65537)
    if response.status!=200 or len(raw)>65536:raise ValueError('Invalid receipt response')
   receipt=json.loads(raw)
   if not isinstance(receipt,dict) or receipt.get('source_commit')!=source or not isinstance(receipt.get('native_build'),dict) or receipt['native_build'].get('source_commit')!=source:raise ValueError('Candidate receipt source differs')
   return receipt
  except (OSError,ValueError,http.client.HTTPException) as error:last=type(error).__name__
  time.sleep(min(poll,max(0,deadline-time.monotonic())))
 raise RuntimeError('Local candidate readiness failed within budget: '+last)

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--url',required=True);p.add_argument('--source',required=True);a=p.parse_args();wait(a.url,a.source);print('PASS exact-source loopback candidate ready')
