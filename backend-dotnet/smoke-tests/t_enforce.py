import sys; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from t_lib import *
import urllib.request
c,j=req('GET','/clients'); check('no token -> 401',c,401)
c,j=req('GET','/clients',token='garbage.token.value'); check('bad token -> 401',c,401)
c,j=req('POST','/auth/login',{'email':'owner@workshopos.com','password':'password'}); check('login open',c,200); owner=j['token']
c,j=req('POST','/auth/login',{'email':'admin@superadmin.com','password':'password'}); check('superadmin login',c,200); sa=j['token']
c,j=req('GET','/clients',token=owner); check('owner token -> clients 200',c,200)
c,j=req('GET','/products',token=owner); check('owner token -> products 200',c,200)
c,j=req('GET','/admin/companies',token=owner); check('owner on admin portal -> 403',c,403)
c,j=req('GET','/admin/companies',token=sa); check('superadmin on admin portal -> 200',c,200)
c,j=req('GET','/subscriptions/me',token=owner); check('subscription me',c,200)
r=urllib.request.Request('http://127.0.0.1:5199/api/clients',method='OPTIONS',headers={'Origin':'http://localhost:5173','Access-Control-Request-Method':'GET'})
try: code=urllib.request.urlopen(r).status
except urllib.error.HTTPError as e: code=e.code
check('CORS preflight not blocked',code,[200,204])
code=urllib.request.urlopen('http://127.0.0.1:5199/swagger/v1/swagger.json').status; check('swagger open',code,200)
sys.exit(summary())
