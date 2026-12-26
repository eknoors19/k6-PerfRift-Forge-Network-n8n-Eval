# Independent evaluation fixture: same local form contract, with server-side audit.
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from uuid import uuid4
from urllib.parse import parse_qs
class H(BaseHTTPRequestHandler):
 def log_request(self, code='-', size='-'):
  self.server.audit.append({'method':self.command,'path':self.path,'status':int(code)})
 def out(self,html):
  self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(('<!doctype html><html><body>'+html+'</body></html>').encode())
 def do_GET(self):
  if self.path=='/':self.out('<h1>Isolated demo fixture</h1><form action="/reserve.php" method="post"><select name="fromPort"><option>Paris</option><option>Boston</option></select><select name="toPort"><option>Rome</option><option>London</option></select><input type="submit" value="Find Flights"></form>')
  else:self.send_error(404)
 def do_POST(self):
  v=parse_qs(self.rfile.read(int(self.headers.get('content-length',0))).decode())
  if self.path=='/reserve.php':
   if v.get('fromPort')!=['Paris'] or v.get('toPort')!=['London']:return self.send_error(400)
   rows=''.join(f'<form method="post" action="/purchase.php"><input type="hidden" name="flight" value="{f}"><input type="submit" value="Choose This Flight"> Flight {f}</form>' for f in [43,234,9696])
   self.out('<h3>Flights from Paris to London:</h3>'+rows)
  elif self.path=='/purchase.php':
   fields=['inputName','address','city','state','zipCode','creditCardNumber','creditCardMonth','creditCardYear','nameOnCard']
   self.out('<h2>Demo reservation</h2><form action="/confirmation.php" method="post">'+''.join(f'<input id="{f}" name="{f}">' for f in fields)+'<select id="cardType" name="cardType"><option value="visa">Visa</option></select><input type="submit" value="Purchase Flight"></form>')
  elif self.path=='/confirmation.php':
   required=['inputName','address','city','state','zipCode','creditCardNumber','creditCardMonth','creditCardYear','nameOnCard','cardType']
   if not all(v.get(f) for f in required) or v['creditCardNumber']!=['4111111111111111']:return self.send_error(400)
   confirmation=uuid4().hex
   self.server.confirmations.append(confirmation)
   self.out('<h1>Thank you for your purchase today!</h1><table><tr><td>Id</td><td>'+confirmation+'</td></tr></table>')
  else:self.send_error(404)
def make_server():
 server=ThreadingHTTPServer(('127.0.0.1',8766),H)
 server.audit=[]
 server.confirmations=[]
 return server

if __name__=='__main__':
 make_server().serve_forever()

