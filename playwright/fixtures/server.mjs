import http from 'node:http';
import { randomUUID } from 'node:crypto';

const html = (body) => '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>PerfRift synthetic QA fixture</title></head><body>'+body+'</body></html>';
const input = (name, type='text') => '<input id="'+name+'" name="'+name+'" type="'+type+'">';
const form = (action, children, button) => '<form action="'+action+'" method="post">'+children+'<input type="submit" value="'+button+'"></form>';
const sessions = new Map();
const server = http.createServer(async (req,res) => {
  const path = new URL(req.url,'http://127.0.0.1').pathname;
  const send = (body, status=200) => { res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}); res.end(html(body)); };
  const redirect = (to) => { res.writeHead(303,{'Location':to}); res.end(); };
  const deny = () => send('<h1>Invalid fixture state or input</h1>',400);
  let data = new URLSearchParams();
  try {
    if (req.method==='POST') {
      let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length>8192) { deny(); return; } }
      data = new URLSearchParams(raw);
    }
    if (path==='/health') { send('ready'); return; }
    if (path==='/blaze/' && req.method==='GET') {
      send('<h1>Choose a flight</h1>'+form('/blaze/reserve.php','<select name="fromPort"><option>Paris</option><option>Boston</option></select><select name="toPort"><option>Rome</option><option>London</option></select>','Find Flights')); return;
    }
    if (path==='/blaze/reserve.php' && req.method==='POST') {
      if (data.get('fromPort')!=='Paris'||data.get('toPort')!=='London') return deny();
      send('<h3>Flights from Paris to London:</h3>'+[43,234,9696].map(id=>form('/blaze/purchase.php','<input type="hidden" name="flight" value="'+id+'">Flight '+id,'Choose This Flight')).join('')); return;
    }
    const fields = ['inputName','address','city','state','zipCode','creditCardNumber','creditCardMonth','creditCardYear','nameOnCard'];
    if (path==='/blaze/purchase.php' && req.method==='POST') {
      if (!['43','234','9696'].includes(data.get('flight'))) return deny();
      send('<h2>Demo reservation</h2>'+form('/blaze/confirmation.php',fields.map(f=>input(f)).join('')+'<select name="cardType" id="cardType"><option value="visa">Visa</option></select>','Purchase Flight')); return;
    }
    if (path==='/blaze/confirmation.php' && req.method==='POST') {
      if (!fields.every(f=>data.get(f))||data.get('cardType')!=='visa'||data.get('creditCardNumber')!=='4111111111111111') return deny();
      send('<h1>Thank you for your purchase today!</h1><table><tr><td>Id</td><td>'+randomUUID()+'</td></tr></table>'); return;
    }

    const login = (err='') => send('<h1>Sauce Demo fixture</h1>'+err+'<form method="post" action="/sauce/login">'+input('user-name')+input('password','password')+'<input id="login-button" type="submit" value="Login"></form>');
    if (path==='/sauce/' && req.method==='GET') return login();
    if (path==='/sauce/login' && req.method==='POST') {
      if (data.get('user-name')!=='fixture_user'||data.get('password')!=='fixture_password') return login('<p role="alert">Invalid demo credentials</p>');
      const id = randomUUID(); sessions.set(id,{cart:false,stage:0});
      res.setHeader('Set-Cookie','fixture_session='+id+'; HttpOnly; SameSite=Strict; Path=/sauce');
      return redirect('/sauce/inventory.html');
    }
    if (path.startsWith('/sauce/')) {
      const id = (req.headers.cookie||'').match(/(?:^|; )fixture_session=([^;]+)/)?.[1];
      const s = id && sessions.get(id);
      if (!s) return deny();
      if (path==='/sauce/inventory.html' && req.method==='GET') {
        return send('<h1>Products</h1><p>Sauce Labs Backpack</p><form method="post" action="/sauce/add"><button id="add-to-cart-sauce-labs-backpack">Add to cart</button></form><a class="shopping_cart_link" href="/sauce/cart.html">Cart '+(s.cart?'<span class="shopping_cart_badge">1</span>':'')+'</a>');
      }
      if (path==='/sauce/add' && req.method==='POST') { s.cart=true; return redirect('/sauce/inventory.html'); }
      if (!s.cart) return deny();
      if (path==='/sauce/cart.html' && req.method==='GET') return send('<h1>Cart</h1><p class="inventory_item_name">Sauce Labs Backpack</p><a id="checkout" href="/sauce/checkout-step-one.html">Checkout</a>');
      if (path==='/sauce/checkout-step-one.html' && req.method==='GET') {
        s.stage=1; return send('<h1>Checkout Details</h1><form action="/sauce/details" method="post">'+['first-name','last-name','postal-code'].map(f=>input(f)).join('')+'<input id="continue" type="submit" value="Continue"></form>');
      }
      if (path==='/sauce/details' && req.method==='POST' && s.stage===1 && ['first-name','last-name','postal-code'].every(f=>data.get(f))) { s.stage=2; return redirect('/sauce/checkout-step-two.html'); }
      if (path==='/sauce/checkout-step-two.html' && req.method==='GET' && s.stage===2) return send('<h1>Order overview</h1><form action="/sauce/finish" method="post"><button id="finish">Finish</button></form>');
      if (path==='/sauce/finish' && req.method==='POST' && s.stage===2) { s.stage=3; return redirect('/sauce/checkout-complete.html'); }
      if (path==='/sauce/checkout-complete.html' && req.method==='GET' && s.stage===3) return send('<h1 class="complete-header">Thank you for your order!</h1>');
    }
    send('<h1>Not found</h1>',404);
  } catch { if (!res.headersSent) send('<h1>Fixture error</h1>',500); else res.destroy(); }
});
server.listen(8768,'127.0.0.1',()=>console.log('Synthetic UI fixture: http://127.0.0.1:8768'));
