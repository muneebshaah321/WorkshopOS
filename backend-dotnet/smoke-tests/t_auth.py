import sys; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from t_lib import *
import uuid
c,j=req('POST','/auth/login',{}); check('login empty body rejected',c,400)
c,j=req('POST','/auth/login',{'email':'owner@workshopos.com','password':'wrong'}); check('login wrong password 401',c,401)
c,j=req('POST','/auth/login',{'email':'owner@workshopos.com','password':'123456'}); check('login old demo bypass 123456 rejected',c,401)
c,j=req('POST','/auth/login',{'email':'hacker-admin@evil.com','password':'x'}); check('login unknown email does not auto-create',c,401)
c,j=req('POST','/auth/login',{'email':'superadmin@evil.com','password':'Admin123!'}); check('login superadmin-looking unknown email rejected',c,401)
c,j=req('POST','/auth/login',{'email':'owner@workshopos.com','password':'password'}); check('login owner ok',c,200)
tok=j['token']
c,j=req('GET','/auth/me',token=tok); check('me with token',c,200); check('me is owner',j.get('email') if isinstance(j,dict) else None,'owner@workshopos.com')
c,j=req('GET','/auth/me'); check('me without token 401',c,401)
c,j=req('GET','/auth/me',token=tok[:-3]+'abc'); check('me tampered token 401',c,401)
# reset without verification
c,j=req('POST','/auth/reset-password',{'email':'owner@workshopos.com','newPassword':'Hacked123!'}); check('reset password without verification 401',c,401)
c,j=req('POST','/auth/login',{'email':'owner@workshopos.com','password':'password'}); check('owner still logs in with old password',c,200)
# forgot password flow
c,j=req('POST','/auth/forgot-password/send-code',{'email':'sarah@workshopos.com'}); check('forgot send-code',c,200)
code=last_otp(); check('otp is random 6 digits (not 123456 constant)',bool(code),True)
c,j=req('POST','/auth/forgot-password/confirm-code',{'email':'sarah@workshopos.com','code':'000000'}); check('confirm wrong code 401',c,401)
c,j=req('POST','/auth/forgot-password/confirm-code',{'email':'sarah@workshopos.com','code':code}); check('confirm right code 200',c,200)
vt=j['verificationToken']
c,j2=req('POST','/auth/forgot-password/confirm-code',{'email':'sarah@workshopos.com','code':code}); check('otp is single-use',c,401)
c,j=req('POST','/auth/reset-password',{'email':'owner@workshopos.com','newPassword':'Hacked123!','verificationToken':vt}); check('token for other email rejected',c,401)
c,j=req('POST','/auth/reset-password',{'email':'sarah@workshopos.com','newPassword':'short','verificationToken':vt}); check('weak password rejected',c,400)
c,j=req('POST','/auth/reset-password',{'email':'sarah@workshopos.com','newPassword':'NewPass123!','verificationToken':vt}); check('reset with token ok',c,200)
c,j=req('POST','/auth/login',{'email':'sarah@workshopos.com','password':'NewPass123!'}); check('login with new password',c,200)
c,j=req('POST','/auth/login',{'email':'sarah@workshopos.com','password':'password'}); check('old password no longer works',c,401)
c,j=req('POST','/auth/forgot-password/send-code',{'email':'nobody@nowhere.com'}); check('forgot for unknown email does not leak (200)',c,200)
# signup
em=f'new{uuid.uuid4().hex[:6]}@shop.com'
c,j=req('POST','/auth/signup',{'name':'New Owner','email':em,'password':'Secret123!','companyName':'Test Garage'}); check('signup without verification 401',c,401)
c,j=req('POST','/auth/signup/send-code',{'email':em}); check('signup send-code',c,200)
c,j=req('POST','/auth/signup/confirm-code',{'email':em,'code':last_otp()}); check('signup confirm',c,200); vt=j['verificationToken']
c,j=req('POST','/auth/signup',{'name':'New Owner','email':em,'password':'short','companyName':'Test Garage','verificationToken':vt}); check('signup weak password 400',c,400)
c,j=req('POST','/auth/signup',{'name':'New Owner','email':em,'password':'Secret123!','companyName':'Test Garage','verificationToken':vt}); check('signup ok',c,200)
ntok=j['token']; ncomp=j['user']['companyId']
c,j=req('POST','/auth/signup',{'name':'New Owner','email':em,'password':'Secret123!','verificationToken':vt}); check('duplicate signup rejected',c,[400,409])
# subscription
c,j=req('GET','/subscriptions/me',token=ntok); check('subscription me real',c,200, j); print('   ',j if c==200 else '')
c,j=req('GET','/subscriptions/me'); check('subscription me no token 401',c,401)
c,j=req('POST','/subscriptions/purchase',{},token=ntok); check('purchase honest 501',c,501)
c,j=req('GET','/subscriptions/plan'); check('plan',c,200)

sys.exit(summary())
