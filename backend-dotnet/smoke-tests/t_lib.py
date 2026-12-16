import os, json, urllib.request, urllib.error, re, sys
B='http://127.0.0.1:5199/api'
results=[]
def req(method, path, body=None, token=None, raw=False):
    data=json.dumps(body).encode() if body is not None else None
    r=urllib.request.Request(B+path if path.startswith('/') else path, data=data, method=method)
    if body is not None: r.add_header('Content-Type','application/json')
    if token: r.add_header('Authorization','Bearer '+token)
    try:
        resp=urllib.request.urlopen(r); code=resp.status; txt=resp.read().decode()
    except urllib.error.HTTPError as e:
        code=e.code; txt=e.read().decode()
    try: js=json.loads(txt) if txt else None
    except Exception: js=txt
    return code, js
def check(name, got, exp, info=None):
    ok = got in exp if isinstance(exp,(list,tuple,set)) else got==exp
    results.append((ok,name,got,exp,info))
    print(('PASS' if ok else 'FAIL'), name, '->', got, '' if ok else f'(expected {exp}) {str(info)[:300]}')
    return ok
def summary():
    f=[r for r in results if not r[0]]
    print(f'\n{len(results)-len(f)}/{len(results)} passed')
    return len(f)
def last_otp():
    s=open(os.environ.get('API_LOG','api.log')).read()
    m=re.findall(r'verification code is (\d{6})',s)
    return m[-1] if m else None
