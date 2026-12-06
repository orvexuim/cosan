import os, io
import pymupdf
from build import SLIDES, W, H, ASSETS, INK, CHAR, GOLD, CREAM, WHITE, MUTED, LINE, GOLDSOFT
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor

def hc(h): return HexColor(h)

def qc_render():
    doc=pymupdf.open('COSAN_Presentation.pdf')
    print('pdf pages:',doc.page_count)
    outdir=os.path.join(ASSETS,'rendered'); os.makedirs(outdir,exist_ok=True)
    for i,page in enumerate(doc):
        pix=page.get_pixmap(dpi=90)
        p=os.path.join(outdir,'slide-%02d.png'%(i+1)); pix.save(p)
        # ink coverage
        import PIL.Image as I
        im=I.open(p).convert('L'); px=list(im.getdata())
        nonwhite=sum(1 for v in px if v<245)/len(px)
        print('  slide %02d %dx%d ink=%.2f'%(i+1,pix.width,pix.height,nonwhite))
    return doc.page_count

def qc_bounds():
    bad=[]
    for i,sd in enumerate(SLIDES):
        for el in sd['els']:
            t=el['t']
            if t in ('rect','text','image','chip'):
                if el['x']<-0.01 or el['y']<-0.01 or el['x']+el['w']>W+0.02 or el['y']+el['h']>H+0.02:
                    bad.append((i+1,t,round(el['x'],2),round(el['y'],2),round(el['x']+el['w'],2),round(el['y']+el['h'],2)))
    print('out-of-bounds elements:',len(bad))
    for b in bad[:20]: print('  ',b)
    # overflow heuristic
    over=[]
    for i,sd in enumerate(SLIDES):
        for el in sd['els']:
            if el['t']!='text': continue
            for para in el['paras']:
                approx=el['w']*72.0/(para['size']*0.52)
                if len(para['text'])>approx*1.02:
                    over.append((i+1,para['size'],round(approx),len(para['text']),para['text'][:42]))
    print('possible text overflows:',len(over))
    for o in over[:20]: print('  ',o)

def exec_summary(path='COSAN_Executive_Summary.pdf'):
    c=canvas.Canvas(path,pagesize=(595,842))
    c.setFillColor(hc(CREAM)); c.rect(0,0,595,842,fill=1,stroke=0)
    c.setFillColor(hc(INK)); c.rect(0,742,595,100,fill=1,stroke=0)
    c.setFillColor(hc(GOLD)); c.rect(0,738,595,4,fill=1,stroke=0)
    c.setFillColor(hc(CREAM)); c.setFont('Times-Bold',34); c.drawString(40,795,'COSAN')
    c.setFont('Helvetica',10.5); c.setFillColor(hc(GOLDSOFT)); c.drawString(40,776,'A Modern E-Commerce Platform')
    c.setFillColor(hc(MUTED)); c.drawString(40,760,'Executive Summary · 2026')
    y=700
    def h(t):
        nonlocal y
        c.setFillColor(hc(GOLD)); c.setFont('Helvetica-Bold',9); c.drawString(40,y,t.upper()); y-=16
    def p(t,size=10.5,color=INK,lead=14):
        nonlocal y
        c.setFillColor(hc(color)); c.setFont('Helvetica',size)
        # wrap
        words=t.split(); line=''
        for w in words:
            if c.stringWidth(line+' '+w,'Helvetica',size)>515:
                c.drawString(40,y,line); y-=lead; line=w
            else: line=(line+' '+w).strip()
        if line: c.drawString(40,y,line); y-=lead
    h('Overview')
    p('COSAN is a footwear e-commerce platform: a refined storefront for customers and a professional console for the team running the store. Both sides share one secure API and one database, so products, stock, orders and customers stay consistent.')
    y-=6; h('Main features')
    for it in ['Customer storefront: catalogue, product pages, cart, checkout and accounts.',
               'Cash on Delivery checkout in MAD, with explicit order-currency snapshots.',
               'Admin dashboard: overview analytics, products, orders, customers, inventory, discounts and admin users.',
               'Product management with variants, per-variant stock and multiple images.',
               'Admin-only image uploads: validated, stored in Cloudinary, URL saved on the product.']:
        c.setFillColor(hc(GOLD)); c.circle(44,y+3,1.8,fill=1,stroke=0); c.setFillColor(hc(INK)); c.setFont('Helvetica',10)
        # wrap bullet
        words=it.split(); line=''
        for w in words:
            if c.stringWidth(line+' '+w,'Helvetica',10)>495:
                c.drawString(54,y,line); y-=13; line=w
            else: line=(line+' '+w).strip()
        if line: c.drawString(54,y,line); y-=13
    y-=4; h('Technology')
    p('Frontend: HTML, CSS, JavaScript (no framework, no build step). Backend: Node.js and Express. Data: PostgreSQL with Prisma ORM. Cache and rate limiting: Redis. Images: Cloudinary. Testing: Jest and Supertest.',10,INK,13)
    y-=4; h('Current status')
    p('Implemented and tested: storefront, catalogue, cart, COD checkout, accounts, admin dashboard and product CRUD. Test suite: 160 passed, 0 failed, 1 skipped.',10,INK,13)
    p('Requires configuration: Cloudinary live uploads, email delivery, hosting and staging services. Limited or planned: Store Settings, image public-ID cleanup, real product photography, payment providers (disabled) and production launch.',10,INK,13)
    y-=4; h('Next steps')
    p('1) Verify live Cloudinary uploads.  2) Configure staging infrastructure.  3) Complete integration testing.  4) Deploy and verify staging.  5) Prepare production and launch.',10,INK,13)
    c.setFillColor(hc(LINE)); c.rect(40,52,515,1,fill=1,stroke=0)
    c.setFillColor(hc(MUTED)); c.setFont('Helvetica',8.5)
    c.drawString(40,36,'COSAN — Building a Better Digital Shopping Experience.')
    c.drawRightString(555,36,'Not publicly launched · COD only')
    c.save()

TITLES=['Cover','The Vision','The Problem','The Solution','Customer Experience','Product Management','Admin Dashboard','Product Images','Technology Stack','System Architecture','Security by Design','Testing & Quality','Current Status','Roadmap & Conclusion']
TRANS=['Let us start with why COSAN exists.','That vision only matters if the day-to-day is simple — here is the problem it targets.','COSAN answers those problems with one platform.','Now let us look at it from the customer side.','Products are the heart of the store — this is how they are managed.','This is the console the store team uses.','Images are a critical part of a premium store.','These are the tools behind the experience.','Let us see how a request moves through the system.','Security is treated as a requirement.','Quality is proven, not assumed.','Here is the honest state of the project today.','And here is the path to launch.']

def notes_md(path='COSAN_Speaker_Notes.md'):
    L=['# COSAN — Speaker Notes','','Fourteen slides. Each entry: what to say, then a transition.','']
    for i,sd in enumerate(SLIDES):
        L.append('## Slide %d — %s'%(i+1,TITLES[i])); L.append('')
        L.append('**Say:** '+sd.get('notes','')); L.append('')
        if i+1<len(SLIDES): L.append('**Transition:** '+TRANS[i]); L.append('')
    L.append('---'); L.append('Close by inviting questions. Do not claim the store is live, and never present mock or disabled payments as real.')
    open(path,'w').write('\n'.join(L))

if __name__=='__main__':
    n=qc_render(); qc_bounds(); exec_summary(); notes_md()
    print('exec summary + notes written; pages',n)
