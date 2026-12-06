import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls

INK="111111"; CHAR="1C1C1C"; GOLD="C8A45D"; CREAM="F5F0E6"; WHITE="FFFFFF"; MUTED="6B6459"; LINE="E4DAC9"; GOLDSOFT="E3CE9B"
def rgb(h): return RGBColor.from_string(h)
W,H=13.333,7.5
prs=Presentation(); prs.slide_width=Inches(W); prs.slide_height=Inches(H)
BLANK=prs.slide_layouts[6]

def slide(bg=CREAM):
    s=prs.slides.add_slide(BLANK)
    r=s.shapes.add_shape(MSO_SHAPE.RECTANGLE,0,0,prs.slide_width,prs.slide_height)
    r.fill.solid(); r.fill.fore_color.rgb=rgb(bg); r.line.fill.background(); r.shadow.inherit=False
    return s

def rect(s,x,y,w,h,fill,line=None,radius=None):
    shp=s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE,Inches(x),Inches(y),Inches(w),Inches(h))
    shp.fill.solid(); shp.fill.fore_color.rgb=rgb(fill)
    if line: shp.line.color.rgb=rgb(line); shp.line.width=Pt(1)
    else: shp.line.fill.background()
    shp.shadow.inherit=False
    if radius:
        try: shp.adjustments[0]=radius
        except Exception: pass
    return shp

def text(s,x,y,w,h,lines,align=PP_ALIGN.LEFT,anchor=MSO_ANCHOR.TOP):
    tb=s.shapes.add_textbox(Inches(x),Inches(y),Inches(w),Inches(h)); tf=tb.text_frame
    tf.word_wrap=True; tf.vertical_anchor=anchor
    tf.margin_left=0; tf.margin_right=0; tf.margin_top=0; tf.margin_bottom=0
    for i,(t,size,color,bold,font,space) in enumerate(lines):
        p=tf.paragraphs[0] if i==0 else tf.add_paragraph()
        p.alignment=align; p.space_after=Pt(space)
        r=p.add_run(); r.text=t
        r.font.size=Pt(size); r.font.bold=bold; r.font.name=font; r.font.color.rgb=rgb(color)
    return tb

def T(t,size,color,bold=False,font="Arial",space=0): return (t,size,color,bold,font,space)
def code(s,x,y,w,h,lines):
    box=rect(s,x,y,w,h,CHAR,radius=0.08)
    tb=s.shapes.add_textbox(Inches(x+0.18),Inches(y+0.12),Inches(w-0.36),Inches(h-0.24)); tf=tb.text_frame
    tf.word_wrap=True; tf.margin_left=0; tf.margin_right=0; tf.margin_top=0; tf.margin_bottom=0
    for i,ln in enumerate(lines):
        p=tf.paragraphs[0] if i==0 else tf.add_paragraph(); p.space_after=Pt(4)
        r=p.add_run(); r.text=ln; r.font.size=Pt(12); r.font.name="Consolas"; r.font.color.rgb=rgb(GOLDSOFT)
    return tb

def transition(s, kind="fade"):
    s._element.append(parse_xml('<p:transition %s spd="med"><p:%s/></p:transition>' % (nsdecls('p'), kind)))

def animate(s, auto_ids, click_ids):
    ctr=[2]
    def nid():
        ctr[0]+=1; return ctr[0]
    groups=[]
    if auto_ids:
        inner=[]
        for spid in auto_ids:
            a=nid(); b=nid(); c=nid()
            inner.append('<p:par><p:cTn id="%d" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" nodeType="withEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:set><p:cBhvr><p:cTn id="%d" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="%d"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set><p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="%d" dur="350"/><p:tgtEl><p:spTgt spid="%d"/></p:tgtEl></p:cBhvr></p:animEffect></p:childTnLst></p:cTn></p:par>'%(a,b,spid,c,spid))
        groups.append('<p:par><p:cTn id="%d" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="%d" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>%s</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>'%(nid(),nid(),''.join(inner)))
    for spid in click_ids:
        a=nid(); b=nid(); c=nid(); d=nid(); e=nid()
        groups.append('<p:par><p:cTn id="%d" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="%d" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="%d" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" nodeType="clickEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:set><p:cBhvr><p:cTn id="%d" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="%d"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set><p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="%d" dur="400"/><p:tgtEl><p:spTgt spid="%d"/></p:tgtEl></p:cBhvr></p:animEffect></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>'%(a,b,c,d,spid,e,spid))
    builds=''.join('<p:bldP spid="%d" grpId="0" build="allAtOnce"/>'%spid for spid in (auto_ids+click_ids))
    xml=('<p:timing %s><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>%s</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst><p:bldLst>%s</p:bldLst></p:timing>'%(nsdecls('p'),''.join(groups),builds))
    s._element.append(parse_xml(xml))

def head(s,kicker,title,dark=False):
    fg=CREAM if dark else INK
    k=text(s,0.9,0.5,10.5,0.35,[T(kicker,11,GOLD,True)])
    t=text(s,0.9,0.82,11.6,0.95,[T(title,31,fg,True,"Georgia")])
    return [k.shape_id,t.shape_id]
def foot(s,n,dark=False):
    fg="9A9184" if dark else MUTED
    text(s,0.9,7.05,6,0.3,[T("COSAN · How to Run",9.5,fg)])
    text(s,11.4,7.05,1.6,0.3,[T("%d / 12"%n,9.5,fg)],align=PP_ALIGN.RIGHT)
def step(s,x,y,w,h,num,title,*body):
    if len(body)==1 and isinstance(body[0],(list,tuple)): body=tuple(body[0])
    rect(s,x,y,w,h,WHITE,line=LINE,radius=0.06)
    nb=text(s,x+0.22,y+0.18,0.7,0.5,[T(num,19,GOLD,True,"Georgia")])
    tt=text(s,x+0.88,y+0.2,w-1.05,0.4,[T(title,14,INK,True)])
    bd=text(s,x+0.88,y+0.62,w-1.05,h-0.8,[T(l,11,MUTED,False,"Arial",3) for l in body])
    return [nb.shape_id,tt.shape_id,bd.shape_id]

# 1 Cover
s=slide(INK)
a=[]
a.append(text(s,0.9,1.5,8.0,0.4,[T("SETUP GUIDE",12,GOLD,True)]).shape_id)
a.append(text(s,0.9,1.95,9.5,1.4,[T("How to Run COSAN",46,CREAM,True,"Georgia")]).shape_id)
rect(s,0.95,3.55,1.4,0.05,GOLD)
a.append(text(s,0.9,3.8,8.2,0.5,[T("Local setup in 8 steps",18,GOLDSOFT)]).shape_id)
a.append(text(s,0.9,4.35,8.2,0.7,[T("From clone to a running storefront and admin console.",13,"B8AE9E")]).shape_id)
cl=[]
for i,lab in enumerate(["Node 20+","PostgreSQL","Redis","Cloudinary (optional)"]):
    rect(s,0.9+i*2.55,5.5,2.35,0.5,CHAR,line=GOLD,radius=0.5)
    cl.append(text(s,0.9+i*2.55,5.62,2.35,0.3,[T(lab,10.5,GOLDSOFT,True)],align=PP_ALIGN.CENTER).shape_id)
animate(s,a,cl); transition(s,"fade")

# 2 Prerequisites
s=slide(CREAM); a=head(s,"BEFORE YOU START","What you need")
cl=[]
cl+=step(s,0.9,2.05,5.6,1.85,"01","Node.js 20+","Runtime for the backend. Verify with  node -v")
cl+=step(s,6.85,2.05,5.6,1.85,"02","PostgreSQL 15+","Primary database. Verify with  psql --version")
cl+=step(s,0.9,4.15,5.6,1.85,"03","Redis 7+","Rate limiting and readiness checks.")
cl+=step(s,6.85,4.15,5.6,1.85,"04","Git","Clone the repository from GitHub.")
animate(s,a,cl); transition(s,"fade"); foot(s,2)

# 3 Clone & install
s=slide(CREAM); a=head(s,"STEP 1","Clone and install")
c=code(s,0.9,2.15,7.0,2.5,["git clone https://github.com/orvexuim/cosan.git","cd cosan/backend","npm ci"])
cl=[c.shape_id]+step(s,8.25,2.15,4.2,2.5,"→","Install","Backend dependencies install with npm ci.","The frontend needs no build step.")
animate(s,a,cl); transition(s,"push"); foot(s,3)

# 4 Environment
s=slide(CREAM); a=head(s,"STEP 2","Configure environment")
c=code(s,0.9,2.15,7.0,2.9,["cp .env.example .env","# edit .env","DATABASE_URL=postgresql://...","REDIS_URL=redis://localhost:6379","JWT_SECRET=...  JWT_REFRESH_SECRET=...","CORS_ORIGIN=http://localhost:8080"])
cl=[c.shape_id]+step(s,8.25,2.15,4.2,2.9,"→","Key variables","Database + Redis URLs, two strong JWT secrets, CORS origin.","Payments: COD on; YouCan Pay, Stripe, PayPal off.","Cloudinary is optional for now.")
animate(s,a,cl); transition(s,"push"); foot(s,4)

# 5 Database
s=slide(CREAM); a=head(s,"STEP 3","Set up the database")
c=code(s,0.9,2.15,7.0,3.0,["createdb cosman","cd backend","npx prisma migrate deploy","npx prisma generate","npm run seed"])
cl=[c.shape_id]+step(s,8.25,2.15,4.2,3.0,"→","Migrations only","Apply the Prisma migration history, then generate the client.","Seed adds fictional demo data.","Never use prisma db push.")
animate(s,a,cl); transition(s,"push"); foot(s,5)

# 6 Redis
s=slide(CREAM); a=head(s,"STEP 4","Start Redis")
c=code(s,0.9,2.15,7.0,2.2,["redis-server --daemonize yes","redis-cli ping   # expect PONG"])
cl=[c.shape_id]+step(s,8.25,2.15,4.2,2.2,"→","Why Redis","Shared rate limiting and the readiness check.")
animate(s,a,cl); transition(s,"push"); foot(s,6)

# 7 Backend
s=slide(CREAM); a=head(s,"STEP 5","Start the backend")
c=code(s,0.9,2.15,7.0,2.9,["cd backend","npm run dev        # development","npm run start:prod # production mode","curl localhost:5000/api/health","curl localhost:5000/api/health/ready"])
cl=[c.shape_id]+step(s,8.25,2.15,4.2,2.9,"→","Verify","API base: http://localhost:5000/api/v1","Health: /api/health","Readiness: DB + Redis must both be ok.")
animate(s,a,cl); transition(s,"push"); foot(s,7)

# 8 Frontend
s=slide(CREAM); a=head(s,"STEP 6","Serve the frontend")
c=code(s,0.9,2.15,7.0,2.4,["cd frontend","python3 -m http.server 8080","# open http://localhost:8080"])
cl=[c.shape_id]+step(s,8.25,2.15,4.2,2.4,"→","Pages","index.html · shop.html · checkout.html","admin.html for the dashboard.","Vanilla HTML/CSS/JS, no build step.")
animate(s,a,cl); transition(s,"push"); foot(s,8)

# 9 Admin & images
s=slide(CREAM); a=head(s,"STEP 7","Sign in and upload images")
cl=[]
cl+=step(s,0.9,2.05,5.6,2.5,"→","Admin sign-in","Use the seeded admin account.","Open http://localhost:8080/admin.html")
cl+=step(s,6.85,2.05,5.6,2.5,"→","Product images","Set CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET on the server.","Until configured, uploads return 503 with a clear message.")
note=text(s,0.9,4.85,11.6,0.9,[T("Uploads are admin-only, JPG/PNG/WebP, max 5 MB each, multiple images supported. Credentials never reach the browser.",11,MUTED)])
animate(s,a,cl+[note.shape_id]); transition(s,"push"); foot(s,9)

# 10 Tests
s=slide(CREAM); a=head(s,"STEP 8","Run the tests")
c=code(s,0.9,2.15,6.4,2.4,["cd backend","npm test","npx prisma validate"])
cl=[c.shape_id]
for i,(v,l,c2) in enumerate([("160","passed",INK),("0","failed",GOLD),("1","skipped",INK)]):
    x=0.9+i*2.2
    rect(s,x,4.85,2.0,1.5,WHITE,line=LINE,radius=0.08)
    cl.append(text(s,x,4.98,2.0,0.7,[T(v,34,c2,True,"Georgia")],align=PP_ALIGN.CENTER).shape_id)
    cl.append(text(s,x,5.7,2.0,0.3,[T(l,10.5,MUTED)],align=PP_ALIGN.CENTER).shape_id)
cl.append(text(s,7.7,2.2,4.7,2.4,[T("Jest unit and integration suites cover auth, orders, payments gating and uploads.",11,MUTED),T("Live Cloudinary uploads are not yet tested (needs credentials).",11,MUTED,space=0)]).shape_id)
animate(s,a,cl); transition(s,"fade"); foot(s,10)

# 11 Troubleshooting
s=slide(CREAM); a=head(s,"IF SOMETHING BREAKS","Troubleshooting")
cl=[]
items=[("P3005","Existing DB without history → baseline it, then migrate deploy."),
       ("5432 refused","PostgreSQL is not running. Start it, then retry."),
       ("6379 refused","Redis is not running. Start it, then retry."),
       ("CORS error","Set CORS_ORIGIN to the exact frontend origin."),
       ("403 on admin","You are not an ADMIN. Sign in with an admin account."),
       ("503 on upload","Cloudinary credentials are missing on the server.")]
for i,(t,b) in enumerate(items):
    x=0.9+(i%3)*3.85; y=2.05+(i//3)*2.15
    cl+=step(s,x,y,3.65,1.9,"!","%s"%t,[b])
animate(s,a,cl); transition(s,"fade"); foot(s,11)

# 12 Recap
s=slide(INK); a=head(s,"YOU'RE READY","Eight steps to a running COSAN",dark=True)
cl=[]
steps=["Clone repository","Configure .env","Run migrations","Start Redis","Start backend","Serve frontend","Admin + images","Run tests"]
for i,st in enumerate(steps):
    x=0.9+(i//4)*6.0; y=2.0+(i%4)*0.95
    rect(s,x,y,5.6,0.75,CHAR,line="3A362E",radius=0.5)
    cl.append(text(s,x+0.25,y+0.2,0.4,0.4,[T("✓",13,GOLD,True)]).shape_id)
    cl.append(text(s,x+0.7,y+0.2,4.6,0.4,[T(st,13,CREAM)]).shape_id)
cl.append(text(s,0.9,6.05,11.6,0.5,[T("COD only  ·  YouCan Pay stays disabled  ·  nothing is deployed",12,GOLDSOFT)]).shape_id)
animate(s,a,cl); transition(s,"fade")
prs.save("COSAN_How_To_Run_Animated.pptx")
print("slides:",len(prs.slides))
