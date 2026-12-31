"""Redraws the app icons (needs Python with Playwright)."""
from playwright.sync_api import sync_playwright
import base64, pathlib
HTML = """<canvas id=c width=512 height=512></canvas><script>
const c=document.getElementById('c').getContext('2d');c.lineJoin='round';
const E=(x,y,rx,ry,f,l)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,7);c.fillStyle=f;c.fill();if(l){c.lineWidth=l;c.strokeStyle='#1d2430';c.stroke()}};
const P=(p,f,l)=>{c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fillStyle=f;c.fill();if(l){c.lineWidth=l;c.strokeStyle='#1d2430';c.stroke()}};
c.fillStyle='#1f7fc4';c.fillRect(0,0,512,512);E(256,300,235,200,'#f4d690');E(256,296,205,170,'#86cf58');
for(let i=0;i<4;i++)P([110+i*55,175-i*22,120+i*55,95-i*22,175+i*55,148-i*22],'#ffb83d',9);
c.beginPath();c.roundRect(150,120,260,170,70);c.fillStyle='#e8432e';c.fill();c.lineWidth=12;c.strokeStyle='#1d2430';c.stroke();
E(318,180,40,44,'#fff',9);E(332,186,22,24,'#1d2430');E(340,172,8,8,'#fff');
P([270,252,292,280,314,252],'#fff',6);P([320,252,342,280,364,252],'#fff',6);
c.beginPath();c.roundRect(96,266,320,90,36);c.fillStyle='#e8432e';c.fill();c.stroke();
for(const x of[160,352]){E(x,370,66,66,'#2b303b',12);E(x,370,28,28,'#cfd6e2',9)}
</script>"""
out = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'icons'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome'); pg = b.new_page(); pg.set_content(HTML)
    for size in (192, 512):
        data = pg.evaluate(f"()=>{{const s=document.createElement('canvas');s.width=s.height={size};s.getContext('2d').drawImage(document.getElementById('c'),0,0,{size},{size});return s.toDataURL().split(',')[1]}}")
        (out / f'icon-{size}.png').write_bytes(base64.b64decode(data))
    banner = pg.evaluate("""()=>{const s=document.createElement('canvas');s.width=320;s.height=180;const g=s.getContext('2d');
      g.fillStyle='#1f7fc4';g.fillRect(0,0,320,180);g.drawImage(document.getElementById('c'),90,-6,140,140);
      g.font='900 34px Arial';g.textAlign='center';g.lineWidth=8;g.strokeStyle='#7a2b12';g.strokeText('DINO WHEELS',160,162);g.fillStyle='#ffe14d';g.fillText('DINO WHEELS',160,162);
      return s.toDataURL().split(',')[1]}""")
    (out / 'tv-banner.png').write_bytes(base64.b64decode(banner))
    b.close()
