import sys; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from t_lib import *
import uuid
u=uuid.uuid4().hex[:6]; ph=str(int(u,16)%10**7).zfill(7)
def idof(j): 
    return (j.get('id') or j.get('_id')) if isinstance(j,dict) else None
# ---- manufacturers / models
c,j=req('POST','/manufacturers',{'name':f'Mfr{u}','description':'t'}); check('manufacturer create',c,[200,201],j); mid=idof(j)
c,j2=req('POST','/manufacturers',{'name':f'Mfr{u}'}); check('manufacturer duplicate name 409',c,409,j2)
c,j2=req('POST','/manufacturers',{'name':''}); check('manufacturer empty name 400',c,400)
c,j=req('PUT',f'/manufacturers/{mid}',{'name':f'Mfr{u}x','description':'u'}); check('manufacturer update',c,200,j)
c,j=req('POST','/models',{'manufacturerId':mid,'name':f'Mod{u}','vinNumber':'VIN'}); check('model create',c,[200,201],j); modid=idof(j)
c,j2=req('POST','/models',{'manufacturerId':'does-not-exist','name':'X'}); check('model with bad manufacturer 404',c,404,j2)
c,j2=req('POST','/models',{'manufacturerId':mid,'name':f'Mod{u}'}); check('duplicate model name 409',c,409,j2)
c,j2=req('DELETE',f'/manufacturers/{mid}'); check('manufacturer with models cannot be deleted 409',c,409,j2)
c,j=req('GET','/models'); check('models list',c,200)
# ---- clients & vehicles
c,j=req('POST','/clients',{'name':'Test Client','phone':f'+1 555{ph}','email':f'c{u}@t.com','country':'United States','city':'Austin','vehicles':[{'registrationNumber':f'REG{u}','make':'Toyota','model':'Corolla','year':'2020','vin':f'VIN{u}'.upper(),'transmission':'Automatic','fuelType':'Petrol'}]}); check('client create',c,201,j); cid=j['id']; vid=j['vehicles'][0]['id']
c,j2=req('POST','/clients',{'name':'Dup','phone':'+1 5551234','email':f'c{u}@t.com','country':'US'}); check('client duplicate email 409',c,409)
c,j2=req('POST','/clients',{'name':'A','phone':'','country':''}); check('client validation 400',c,400)
c,j2=req('POST','/clients',{'name':'Dup VIN','phone':'+1 5552345','country':'US','vehicles':[{'registrationNumber':'Z','make':'a','model':'b','vin':f'VIN{u}'.upper()}]}); check('duplicate VIN 409',c,409,j2)
c,j=req('GET',f'/clients/{cid}'); check('client get',c,200)
c,j=req('GET',f'/clients?search=Test'); check('client search',c,200); 
c,j=req('PUT',f'/clients/{cid}',{'name':'Test Client 2','phone':f'+1 555{ph}','email':f'c{u}@t.com','country':'United States'}); check('client update',c,200,j)
c,j=req('POST',f'/clients/{cid}/vehicles',{'registrationNumber':f'R2{u}','make':'Honda','model':'Civic','year':'2019'}); check('vehicle add',c,201,j); v2=j['id']
c,j=req('PUT',f'/clients/{cid}/vehicles/{v2}',{'registrationNumber':f'R2{u}','make':'Honda','model':'Accord','year':'2019','transmission':'Manual','fuelType':'Diesel'}); check('vehicle update',c,200,j)
c,j=req('DELETE',f'/clients/{cid}/vehicles/{v2}'); check('vehicle delete',c,204)
c,j=req('GET','/clients/00000000-0000-0000-0000-000000000000'); check('client 404',c,404)
c,j=req('GET','/fleet'); check('fleet list',c,200)
# ---- suppliers / products / inventory
c,j=req('POST','/suppliers',{'name':f'Sup{u}','company':'Co','phone':'+1 555 777','email':f'sup{u}@t.com'}); check('supplier create',c,[200,201],j); sid=idof(j)
c,j=req('PUT',f'/suppliers/{sid}',{'name':f'Sup{u}b','company':'Co','phone':'+1 555 777','email':f'sup{u}@t.com'}); check('supplier update',c,200,j)
c,j=req('POST','/products',{'name':f'Prod{u}','sku':f'SKU{u}','category':'Oil','unit':'pcs','type':'Product','costPrice':10,'salePrice':20,'stockQuantity':5,'minimumStockLevel':2,'supplierId':sid}); check('product create',c,[200,201],j); pid=idof(j)
c,j2=req('POST','/products',{'name':f'Prod{u}2','sku':f'SKU{u}','costPrice':1,'salePrice':2,'stockQuantity':0,'minimumStockLevel':0}); check('product duplicate sku rejected',c,[400,409],j2)
c,j2=req('POST','/products',{'name':'','costPrice':-1,'salePrice':1,'stockQuantity':0,'minimumStockLevel':0}); check('product validation 400',c,400)
c,j=req('POST','/inventory/stock-in',{'productId':pid,'quantity':10,'reason':'test'}); check('stock-in',c,[200,201],j)
c,j=req('GET',f'/products/{pid}'); check('stock after in = 15',j.get('stockQuantity') if isinstance(j,dict) else None,15,j)
c,j=req('POST','/inventory/stock-out',{'productId':pid,'quantity':4,'reason':'use'}); check('stock-out',c,[200,201],j)
c,j2=req('POST','/inventory/stock-out',{'productId':pid,'quantity':9999}); check('stock-out beyond stock rejected',c,[400,409,422],j2)
c,j=req('POST','/inventory/adjust',{'productId':pid,'newStockQuantity':7,'reason':'count'}); check('stock adjust',c,[200,201],j)
c,j=req('GET',f'/products/{pid}'); check('stock after adjust = 7',j.get('stockQuantity') if isinstance(j,dict) else None,7)
c,j=req('GET','/inventory/movements'); check('movements list',c,200); 
c,j=req('GET','/inventory/alerts'); check('alerts',c,200)
c,j=req('PUT',f'/products/{pid}',{'name':f'Prod{u}','sku':f'SKU{u}','category':'Oil','unit':'pcs','type':'Product','costPrice':11,'salePrice':22,'stockQuantity':7,'minimumStockLevel':2}); check('product update',c,200,j)
c,j=req('POST','/packages',{'name':f'Pkg{u}','totalPrice':99,'items':[pid]}); check('package create',c,[200,201],j); pkid=idof(j)
c,j=req('DELETE',f'/packages/{pkid}'); check('package delete',c,[200,204])
# ---- employees / time
c,j=req('POST','/employees',{'name':f'Tech {u}','email':f't{u}@t.com','phone':'+1 5558881234','designation':'Mechanic','speciality':'Engine','isHourlyPaid':True,'hourlyRate':25,'status':'active'}); check('employee create',c,[200,201],j); eid=idof(j)
c,j=req('GET',f'/employees/{eid}/workload'); check('employee workload',c,200,j)
c,j=req('POST','/clock-sessions/start',{'technicianId':eid,'jobRef':'J1','startedAtUtc':'2026-11-07T08:00:00Z'}); check('clock start',c,[200,201],j); sess=idof(j)
c,j2=req('POST','/clock-sessions/start',{'technicianId':eid,'jobRef':'J2'}); check('second open session rejected',c,[400,409,422],j2)
c,j=req('POST','/clock-sessions/end',{'sessionId':sess,'technicianId':eid,'endedAtUtc':'2026-11-07T10:00:00Z'}); check('clock end',c,[200,201],j)
c,j=req('POST','/time-entries',{'employeeId':eid,'employeeName':'T','action':'job_labour','hours':2,'date':'2026-11-01','status':'approved'}); check('time entry create',c,[200,201],j)
c,j=req('GET','/time-entries/summary'); check('time summary',c,200)
# ---- appointments / inspections / estimates / work orders  (FK relations to vehicle)
c,j=req('POST','/appointments',{'clientId':cid,'vehicleId':vid,'service':'Oil change','problem':'Oil leak','scheduledAt':'2026-12-01T10:00:00Z','durationMinutes':60,'priority':'Medium','status':'Scheduled'}); check('appointment create',c,[200,201],j); aid=idof(j)
c,j2=req('POST','/appointments',{'clientId':cid,'vehicleId':str(uuid.uuid4()),'service':'x','problem':'p','scheduledAt':'2026-12-01T10:00:00Z'}); check('appointment unknown vehicle rejected',c,[400,404,409,422],j2)
c,j=req('PATCH',f'/appointments/{aid}/status',{'status':'Completed'}); check('appointment status',c,[200,204],j)
c,j=req('GET','/appointments/stats'); check('appointment stats',c,200)
c,j=req('POST','/inspections',{'clientId':cid,'vehicleId':vid,'mileage':12000,'inspector':'I','inspectedAt':'2026-11-02T09:00:00Z','checklist':[{'label':'Brakes','category':'Safety','status':'ok'}],'photos':[],'suppressWorkflowAutomation':True}); check('inspection create',c,[200,201],j); iid=idof(j)
c,j=req('POST','/estimates',{'clientId':cid,'vehicleId':vid,'lines':[{'description':'Oil','quantity':1,'unitPrice':50}],'taxPercent':10,'discountPercent':0,'status':'draft'}); check('estimate create',c,[200,201],j); estid=idof(j)
if estid:
    c,jj=req('GET',f'/estimates/{estid}'); print('   estimate total fields',{k:v for k,v in jj.items() if 'otal' in k or 'ax' in k})
    c,j=req('POST',f'/estimates/{estid}/approve'); check('estimate approve',c,[200,204],j)
c,j=req('POST','/work-orders',{'clientId':cid,'vehicleId':vid,'estimateId':estid,'technician':'T','status':'pending','priority':'Medium','items':[{'name':'Oil change','description':'Oil change','quantity':1,'unitPrice':50}]}); check('work order create',c,[200,201],j); woid=idof(j)
c,j=req('PATCH',f'/work-orders/{woid}/status',{'status':'In Progress'}); check('work order status',c,[200,204],j)
# ---- repairing / invoice
c,j=req('POST','/repairing',{'clientId':cid,'vehicleId':vid,'clientName':'Test Client','vehicleName':'Toyota','fault':'noise','status':'pending','estimateItems':[{'description':'Part','quantity':2,'price':30}]}); check('repairing create',c,[200,201],j); rid=idof(j)
c,j=req('PUT',f'/repairing/{rid}/start'); check('repairing start',c,[200,204],j)
c,j=req('POST',f'/repairing/{rid}/invoice',{}); check('repairing invoice',c,[200,201],j)
c,j=req('GET','/invoices'); check('invoices list',c,200)
# ---- reminders / exits / purchases
c,j=req('POST','/reminders',{'clientId':cid,'vehicleId':vid,'type':'service','dueDate':'2026-12-15T00:00:00Z','notificationMethod':'email','status':'pending'}); check('reminder create',c,[200,201],j); remid=idof(j)
c,j=req('POST','/vehicle-exits',{'clientId':cid,'vehicleId':vid,'repairsCompleted':True,'status':'pending'}); check('vehicle exit create',c,[200,201],j)
c,j=req('POST','/purchases',{'supplierId':sid,'lines':[{'productId':pid,'quantity':3,'unitCost':10}],'status':'ordered'}); check('purchase create',c,[200,201],j); poid=idof(j)
if poid:
    c,j=req('POST',f'/purchases/{poid}/receive'); check('purchase receive',c,[200,204],j)
    c,j=req('GET',f'/products/{pid}'); check('stock after receive = 10',j.get('stockQuantity') if isinstance(j,dict) else None,10, j)
# ---- relationship: cascade
c,j=req('DELETE',f'/clients/{cid}'); check('client delete (cascade)',c,204,j)
c,j=req('GET',f'/appointments/{aid}'); check('appointment gone after client delete (FK cascade)',c,404)
c,j=req('GET',f'/work-orders/{woid}'); check('work order gone after client delete (FK cascade)',c,404)
c,j=req('GET','/dashboard/stats'); check('dashboard',c,200)
c,j=req('GET','/activity-logs'); check('activity logs',c,200)
req('POST','/inventory/adjust',{'productId':pid,'newStockQuantity':0,'reason':'cleanup'})
c,j=req('DELETE',f'/models/{modid}'); check('model delete',c,[200,204],j)
for path,i in [('manufacturers',mid),('suppliers',sid),('products',pid),('employees',eid)]:
    c,j=req('DELETE',f'/{path}/{i}'); check(f'{path} delete',c,[200,204],j)
sys.exit(summary())
