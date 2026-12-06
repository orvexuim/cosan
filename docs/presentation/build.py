import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader

W, H = 13.333, 7.5
ASSETS = os.path.join(os.path.dirname(__file__), 'assets')

INK='#111111'; CHAR='#1C1C1C'; GOLD='#C8A45D'; CREAM='#F5F0E6'; WHITE='#FFFFFF'
MUTED='#8A8175'; LINE='#E4DACA'; GOLDSOFT='#E7D6AE'; DARKMUTED='#B7AE9E'

def rc(h): return RGBColor.from_string(h.replace('#',''))
def hc(h): return HexColor(h)

def E(t, **k):
    d={'t':t}; d.update(k); return d

def rect(x,y,w,h,fill=None,line=None,lw=1,radius=0.08,shadow=False):
    return E('rect',x=x,y=y,w=w,h=h,fill=fill,line=line,lw=lw,radius=radius)
def text(x,y,w,h,paras,valign='top',pad=0.0):
    return E('text',x=x,y=y,w=w,h=h,paras=paras,valign=valign,pad=pad)
def line(x1,y1,x2,y2,color=GOLD,lw=1.0):
    return E('line',x1=x1,y1=y1,x2=x2,y2=y2,color=color,lw=lw)
def image(x,y,w,h,path):
    return E('image',x=x,y=y,w=w,h=h,path=path)
def chip(x,y,w,h,label,fill=GOLD,fg=INK,size=11,bold=True,radius=0.35):
    return E('chip',x=x,y=y,w=w,h=h,label=label,fill=fill,fg=fg,size=size,bold=bold,radius=radius)

def P(txt,size=14,color=INK,bold=False,font='body',space=0,align='left'):
    return {'text':txt,'size':size,'color':color,'bold':bold,'font':font,'space':space,'align':align}

def _pptx_font(font,bold):
    if font=='display': return 'Georgia'
    return 'Arial'
def _pdf_font(font,bold):
    if font=='display': return 'Times-Bold' if bold else 'Times-Roman'
    return 'Helvetica-Bold' if bold else 'Helvetica'

def render_pptx(slides, path):
    prs=Presentation(); prs.slide_width=Inches(W); prs.slide_height=Inches(H)
    blank=prs.slide_layouts[6]
    for sd in slides:
        s=prs.slides.add_slide(blank)
        bg=s.shapes.add_shape(MSO_SHAPE.RECTANGLE,0,0,prs.slide_width,prs.slide_height)
        bg.fill.solid(); bg.fill.fore_color.rgb=rc(sd['bg']); bg.line.fill.background()
        bg.shadow.inherit=False
        for el in sd['els']:
            t=el['t']
            if t=='rect':
                shp=s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE if el['radius']>0 else MSO_SHAPE.RECTANGLE,
                    Inches(el['x']),Inches(el['y']),Inches(el['w']),Inches(el['h']))
                if el['radius']>0:
                    try: shp.adjustments[0]=min(0.5, el['radius'])
                    except Exception: pass
                if el['fill']:
                    shp.fill.solid(); shp.fill.fore_color.rgb=rc(el['fill'])
                else:
                    shp.fill.background()
                if el['line']:
                    shp.line.color.rgb=rc(el['line']); shp.line.width=Pt(el['lw'])
                else:
                    shp.line.fill.background()
                shp.shadow.inherit=False
            elif t=='line':
                cn=s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT,Inches(el['x1']),Inches(el['y1']),Inches(el['x2']),Inches(el['y2']))
                cn.line.color.rgb=rc(el['color']); cn.line.width=Pt(el['lw'])
            elif t=='image':
                s.shapes.add_picture(el['path'],Inches(el['x']),Inches(el['y']),Inches(el['w']),Inches(el['h']))
            elif t=='chip':
                shp=s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,Inches(el['x']),Inches(el['y']),Inches(el['w']),Inches(el['h']))
                try: shp.adjustments[0]=el['radius']
                except Exception: pass
                shp.fill.solid(); shp.fill.fore_color.rgb=rc(el['fill']); shp.line.fill.background(); shp.shadow.inherit=False
                tf=shp.text_frame; tf.word_wrap=False
                tf.margin_left=0; tf.margin_right=0; tf.margin_top=0; tf.margin_bottom=0
                p=tf.paragraphs[0]; p.alignment=PP_ALIGN.CENTER
                r=p.add_run(); r.text=el['label']
                r.font.size=Pt(el['size']); r.font.bold=el['bold']; r.font.name='Arial'; r.font.color.rgb=rc(el['fg'])
            elif t=='text':
                tb=s.shapes.add_textbox(Inches(el['x']),Inches(el['y']),Inches(el['w']),Inches(el['h']))
                tf=tb.text_frame; tf.word_wrap=True
                tf.margin_left=Inches(el['pad']); tf.margin_right=Inches(el['pad'])
                tf.margin_top=Inches(el['pad']); tf.margin_bottom=Inches(el['pad'])
                tf.vertical_anchor={'top':MSO_ANCHOR.TOP,'middle':MSO_ANCHOR.MIDDLE,'bottom':MSO_ANCHOR.BOTTOM}[el['valign']]
                first=True
                for para in el['paras']:
                    p=tf.paragraphs[0] if first else tf.add_paragraph(); first=False
                    p.alignment={'left':PP_ALIGN.LEFT,'center':PP_ALIGN.CENTER,'right':PP_ALIGN.RIGHT}[para['align']]
                    p.space_before=Pt(para['space'])
                    r=p.add_run(); r.text=para['text']
                    r.font.size=Pt(para['size']); r.font.bold=para['bold']
                    r.font.name=_pptx_font(para['font'],para['bold']); r.font.color.rgb=rc(para['color'])
        if sd.get('notes'):
            s.notes_slide.notes_text_frame.text=sd['notes']
    prs.save(path)

def _draw_text_pdf(c,el):
    x=el['x']; w=el['w']
    lines=[]
    for para in el['paras']:
        lines.append(para)
    total=0
    for para in lines:
        total += (para['size']/72.0)*1.32 + (para['space']/72.0)
    y=el['y']+el['pad']
    if el['valign']=='middle': y=el['y']+(el['h']-total)/2.0
    elif el['valign']=='bottom': y=el['y']+el['h']-total-el['pad']
    for para in lines:
        c.setFillColor(hc(para['color'])); c.setFont(_pdf_font(para['font'],para['bold']),para['size'])
        yy=H-(y+para['size']/72.0)
        if para['align']=='center': c.drawCentredString((x+w/2.0)*72, yy*72, para['text'])
        elif para['align']=='right': c.drawRightString((x+w-el['pad'])*72, yy*72, para['text'])
        else: c.drawString((x+el['pad'])*72, yy*72, para['text'])
        y += (para['size']/72.0)*1.32 + (para['space']/72.0)

def render_pdf(slides, path):
    c=canvas.Canvas(path, pagesize=(W*72,H*72))
    for sd in slides:
        c.setFillColor(hc(sd['bg'])); c.rect(0,0,W*72,H*72,fill=1,stroke=0)
        for el in sd['els']:
            t=el['t']
            if t=='rect':
                c.setFillColor(hc(el['fill']) if el['fill'] else hc(sd['bg']))
                if el['fill']: c.setFillColor(hc(el['fill']))
                if el['line']: c.setStrokeColor(hc(el['line'])); c.setLineWidth(el['lw'])
                else: c.setStrokeColor(hc(el['fill'] or sd['bg']))
                x=el['x']*72; yy=H*72-(el['y']+el['h'])*72; w=el['w']*72; h=el['h']*72
                if el['radius']>0: c.roundRect(x,yy,w,h,min(w,h)*el['radius'],fill=1 if el['fill'] else 0,stroke=1 if el['line'] else 0)
                else: c.rect(x,yy,w,h,fill=1 if el['fill'] else 0,stroke=1 if el['line'] else 0)
            elif t=='line':
                c.setStrokeColor(hc(el['color'])); c.setLineWidth(el['lw'])
                c.line(el['x1']*72,(H-el['y1'])*72,el['x2']*72,(H-el['y2'])*72)
            elif t=='image':
                c.drawImage(ImageReader(el['path']),el['x']*72,(H-(el['y']+el['h']))*72,el['w']*72,el['h']*72,mask='auto')
            elif t=='chip':
                c.setFillColor(hc(el['fill']))
                x=el['x']*72; yy=H*72-(el['y']+el['h'])*72; w=el['w']*72; h=el['h']*72
                c.roundRect(x,yy,w,h,min(w,h)*el['radius'],fill=1,stroke=0)
                c.setFillColor(hc(el['fg'])); c.setFont('Helvetica-Bold' if el['bold'] else 'Helvetica',el['size'])
                c.drawCentredString((el['x']+el['w']/2.0)*72,(H-(el['y']+el['h']/2.0))*72-el['size']*0.36,el['label'])
            elif t=='text':
                _draw_text_pdf(c,el)
        c.showPage()
    c.save()

from PIL import Image, ImageDraw, ImageFont
FONT_DIRS=['/usr/share/fonts/truetype/dejavu/','/usr/share/fonts/dejavu/','/usr/share/fonts/truetype/liberation/']
def _font(size, bold=False, serif=False):
    names = (['DejaVuSerif-Bold.ttf','DejaVuSerif.ttf'] if serif else (['DejaVuSans-Bold.ttf','DejaVuSans.ttf'] if bold else ['DejaVuSans.ttf']))
    for d in FONT_DIRS:
        for n in names:
            p=d+n
            if os.path.exists(p):
                try: return ImageFont.truetype(p,size)
                except Exception: pass
    return ImageFont.load_default()

def _rr(d,box,r,fill=None,outline=None,width=1):
    x0,y0,a,b=box
    if a<x0 or b<y0: x1,y1=x0+a,y0+b
    else: x1,y1=a,b
    if x1<=x0 or y1<=y0: return
    d.rounded_rectangle([x0,y0,x1,y1],radius=r,fill=fill,outline=outline,width=width)

def _txt(d,xy,s,size,fill,bold=False,serif=False,anchor='la'):
    d.text(xy,s,font=_font(size,bold,serif),fill=fill,anchor=anchor)

def _tag(d,img_w,img_h):
    _txt(d,(img_w-14,img_h-10),'Conceptual visual',12,MUTED,anchor='rs')

def mock_storefront(path):
    Wd,Hd=1200,760; im=Image.new('RGB',(Wd,Hd),CREAM); d=ImageDraw.Draw(im)
    d.rectangle([0,0,Wd,64],fill=WHITE); d.line([0,64,Wd,64],fill=LINE,width=1)
    _txt(d,(40,20),'COSMAN',26,INK,bold=True,serif=True)
    for i,n in enumerate(['Shop','Collections','About']): _txt(d,(760+i*110,26),n,15,INK)
    _txt(d,(1090,26),'Cart (0)',15,GOLD,bold=True)
    d.rectangle([0,64,Wd,470],fill=INK)
    _txt(d,(70,150),'QUIET LUXURY',15,GOLD,bold=True)
    _txt(d,(70,185),'Made to move.',44,CREAM,bold=True,serif=True)
    _txt(d,(70,245),'Handcrafted footwear from Morocco.',20,DARKMUTED)
    _rr(d,[70,320,250,56],28,fill=GOLD); _txt(d,(195,348),'Explore the collection',16,INK,bold=True,anchor='mm')
    _rr(d,[820,120,300,300],18,fill=CHAR,outline=GOLD,width=2)
    _txt(d,(970,270),'COSMAN',30,GOLD,bold=True,serif=True,anchor='mm')
    _txt(d,(970,305),'product photo',14,MUTED,anchor='mm')
    _txt(d,(70,510),'Featured',26,INK,bold=True,serif=True)
    for i,(n,p) in enumerate([('Royal Suede Babouche','1 200 DH'),('Atlas Premium Loafer','1 950 DH'),('Signature Derby','1 600 DH')]):
        x=70+i*360; _rr(d,[x,560,x+320,730],14,fill=WHITE,outline=LINE,width=1)
        _rr(d,[x+14,574,x+306,664],10,fill='#EFE7D8')
        _txt(d,(x+160,619),'COSMAN',18,'#C9BFAE',bold=True,serif=True,anchor='mm')
        _txt(d,(x+20,682),n,15,INK,bold=True); _txt(d,(x+20,708),p,15,GOLD,bold=True)
    _tag(d,Wd,Hd); im.save(path)

def mock_admin(path):
    Wd,Hd=1400,820; im=Image.new('RGB',(Wd,Hd),CREAM); d=ImageDraw.Draw(im)
    d.rectangle([0,0,250,Hd],fill=INK)
    _rr(d,[26,26,58,58],12,fill=GOLD); _txt(d,(42,55),'C',22,INK,bold=True,serif=True,anchor='mm')
    _txt(d,(78,32),'COSMAN',20,CREAM,bold=True,serif=True); _txt(d,(78,56),'Admin Console',12,MUTED)
    nav=['Overview','Products','Categories','Orders','Customers','Inventory','Discounts','Analytics','Admin Users','Store Settings']
    for i,n in enumerate(nav):
        y=120+i*46
        if i==0: _rr(d,[16,y-8,234,y+28],10,fill=CHAR)
        _txt(d,(34,y),n,14,GOLD if i==0 else DARKMUTED,bold=(i==0))
    _txt(d,(290,44),'Overview',30,INK,bold=True,serif=True)
    _rr(d,[1120,40,240,40],20,fill=WHITE,outline=LINE); _txt(d,(1240,60),'admin@cosman.com',12,MUTED,anchor='mm')
    labels=[('Revenue','—'),('Orders','—'),('Customers','—'),('Products','—')]
    for i,(l,v) in enumerate(labels):
        x=290+i*270; _rr(d,[x,110,x+250,210],14,fill=WHITE,outline=LINE)
        _txt(d,(x+18,126),l,12,MUTED); _txt(d,(x+18,150),v,30,INK,bold=True,serif=True)
        _txt(d,(x+18,188),'live data',11,GOLD)
    _rr(d,[290,236,690,300],14,fill=WHITE,outline=LINE); _txt(d,(308,252),'Sales',16,INK,bold=True)
    pts=[(330,470),(400,440),(470,455),(540,400),(610,420),(680,360),(750,380),(820,320),(890,345),(950,300)]
    for i in range(len(pts)-1): d.line([pts[i],pts[i+1]],fill=GOLD,width=3)
    _rr(d,[1000,236,380,300],14,fill=WHITE,outline=LINE); _txt(d,(1018,252),'Best sellers',16,INK,bold=True)
    for i in range(4):
        y=290+i*54; _rr(d,[1018,y,1048,y+30],6,fill='#EFE7D8'); _txt(d,(1060,y+6),'Product '+str(i+1),12,INK); _txt(d,(1330,y+6),'— DH',12,GOLD,anchor='ra')
    _rr(d,[290,556,1090,210],14,fill=WHITE,outline=LINE); _txt(d,(308,572),'Recent orders',16,INK,bold=True)
    for i in range(4):
        y=612+i*36; d.line([308,y+26,1352,y+26],fill='#F0EADF',width=1)
        _txt(d,(308,y),'CSM-••••',12,MUTED); _txt(d,(470,y),'Customer',12,INK); _txt(d,(760,y),'— DH',12,INK); _txt(d,(980,y),'PENDING',11,GOLD)
    _tag(d,Wd,Hd); im.save(path)

def mock_products(path):
    Wd,Hd=1400,820; im=Image.new('RGB',(Wd,Hd),CREAM); d=ImageDraw.Draw(im)
    d.rectangle([0,0,250,Hd],fill=INK)
    _rr(d,[26,26,58,58],12,fill=GOLD); _txt(d,(42,55),'C',22,INK,bold=True,serif=True,anchor='mm')
    _txt(d,(78,32),'COSMAN',20,CREAM,bold=True,serif=True)
    nav=['Overview','Products','Categories','Orders','Customers','Inventory','Discounts','Analytics','Admin Users','Store Settings']
    for i,n in enumerate(nav):
        y=120+i*46
        if i==1: _rr(d,[16,y-8,234,y+28],10,fill=CHAR)
        _txt(d,(34,y),n,14,GOLD if i==1 else DARKMUTED,bold=(i==1))
    _txt(d,(290,44),'Products',30,INK,bold=True,serif=True)
    _rr(d,[1000,40,200,40],20,fill=GOLD); _txt(d,(1100,60),'+ New product',13,INK,bold=True,anchor='mm')
    _rr(d,[290,104,560,40],10,fill=WHITE,outline=LINE); _txt(d,(306,116),'Search products…',12,MUTED)
    _rr(d,[866,104,190,40],10,fill=WHITE,outline=LINE); _txt(d,(880,116),'All categories',12,MUTED)
    _rr(d,[1070,104,150,40],10,fill=WHITE,outline=LINE); _txt(d,(1084,116),'All stock',12,MUTED)
    _rr(d,[290,168,1240,600],14,fill=WHITE,outline=LINE)
    heads=['','Product','Category','Price','Stock','Status']
    xs=[310,470,720,880,1000,1120]
    for x,hh in zip(xs,heads): _txt(d,(x,186),hh,11,MUTED,bold=True)
    d.line([310,212,1500,212],fill=LINE,width=1)
    for i in range(5):
        y=228+i*104
        _rr(d,[310,y,360,y+50],8,fill='#EFE7D8'); _txt(d,(335,y+25),'IMG',10,'#C9BFAE',anchor='mm')
        _txt(d,(470,y+8),'Product name '+(str(i+1)),14,INK,bold=True); _txt(d,(470,y+30),'SKU-00'+str(i+1),11,MUTED)
        _txt(d,(720,y+16),'Footwear',12,INK); _txt(d,(880,y+16),'1 200 DH',12,INK)
        _txt(d,(1000,y+16),str(12+i),12,INK)
        _rr(d,[1120,y+10,90,26],13,fill='#EAF3EC'); _txt(d,(1165,y+23),'Active',10,'#2E7D46',anchor='mm')
        d.line([310,y+82,1500,y+82],fill='#F2ECE1',width=1)
    _tag(d,Wd,Hd); im.save(path)

def mock_upload(path):
    Wd,Hd=1200,760; im=Image.new('RGB',(Wd,Hd),(0,0,0,0)); im=Image.new('RGB',(Wd,Hd),CREAM); d=ImageDraw.Draw(im)
    _rr(d,[60,40,1140,720],16,fill=WHITE,outline=LINE)
    _txt(d,(90,64),'New product',24,INK,bold=True,serif=True)
    _txt(d,(1090,70),'Close',13,MUTED,anchor='ra')
    _txt(d,(90,116),'Product name',11,MUTED); _rr(d,[90,134,470,40],8,fill='#FBF8F2',outline=LINE); _txt(d,(104,146),'Royal Suede Babouche',13,INK)
    _txt(d,(590,116),'SKU',11,MUTED); _rr(d,[590,134,220,40],8,fill='#FBF8F2',outline=LINE); _txt(d,(604,146),'CSM-BAB-01',13,INK)
    _txt(d,(840,116),'Price (MAD)',11,MUTED); _rr(d,[840,134,300,40],8,fill='#FBF8F2',outline=LINE); _txt(d,(854,146),'1200.00',13,INK)
    _txt(d,(90,192),'Description',11,MUTED); _rr(d,[90,210,1050,70],8,fill='#FBF8F2',outline=LINE); _txt(d,(104,224),'Handcrafted suede babouche, soft leather lining.',13,INK)
    _txt(d,(90,300),'Images',11,MUTED)
    for xx in range(100,1060,6): d.point((xx,332),fill=GOLD)
    _rr(d,[90,322,1050,110],10,outline=GOLD,width=2)
    _txt(d,(615,352),'Drag & drop images here, or click to upload',16,INK,bold=True,anchor='mm')
    _txt(d,(615,382),'JPG · PNG · WebP · max 5 MB each · up to 6',12,MUTED,anchor='mm')
    for i in range(4):
        x=90+i*180; _rr(d,[x,448,x+160,548],8,fill='#EFE7D8')
        _txt(d,(x+80,498),'preview',11,'#B7AE9E',anchor='mm')
        _rr(d,[x+128,452,x+156,472],8,fill=INK); _txt(d,(x+142,462),'✕',10,WHITE,anchor='mm')
    _rr(d,[90,576,1050,10],5,fill='#EDE6D8')
    _rr(d,[90,576,700,10],5,fill=GOLD)
    _txt(d,(90,596),'Uploading 3 of 4 images…',12,MUTED)
    _rr(d,[840,628,300,46],23,fill=GOLD); _txt(d,(990,651),'Create product',15,INK,bold=True,anchor='mm')
    _tag(d,Wd,Hd); im.save(path)

def build_assets():
    os.makedirs(ASSETS,exist_ok=True)
    mock_storefront(os.path.join(ASSETS,'ui_storefront.png'))
    mock_admin(os.path.join(ASSETS,'ui_admin.png'))
    mock_products(os.path.join(ASSETS,'ui_products.png'))
    mock_upload(os.path.join(ASSETS,'ui_upload.png'))

def header(kicker,title,dark=False):
    fg=CREAM if dark else INK
    return [text(0.9,0.55,10.5,0.35,[P(kicker,11,GOLD,True)]),
            text(0.9,0.9,11.6,0.95,[P(title,33,fg,True,'display')])]
def footer(n,dark=False):
    fg=DARKMUTED if dark else MUTED
    return [text(0.9,6.98,7,0.3,[P('COSAN · A Modern E-Commerce Platform',10,fg)]),
            text(11.4,6.98,1.1,0.3,[P('%d / 14'%n,10,fg,align='right')])]
def card(x,y,w,h,title,body,dark=False,accent=GOLD):
    bg=CHAR if dark else WHITE; fg=CREAM if dark else INK; bd=DARKMUTED if dark else MUTED
    return [rect(x,y,w,h,fill=bg,line=(None if dark else LINE),lw=1,radius=0.09),
            rect(x+0.28,y+0.30,0.10,0.10,fill=accent,radius=0.05),
            text(x+0.55,y+0.18,w-0.8,0.4,[P(title,14,fg,True)]),
            text(x+0.30,y+0.62,w-0.6,h-0.8,[P(body,11.5,bd)])]

SLIDES=[]

# 1 — Cover
SLIDES.append({'bg':INK,'notes':"Open with the name. COSAN is a modern e-commerce platform for footwear: a refined storefront for customers and a professional console for the team running the store. Keep this slide up while you say the tagline.",'els':[
    rect(0,0,0.22,7.5,fill=GOLD,radius=0),
    text(0.95,1.05,6.3,0.4,[P('PROJECT PRESENTATION',12,GOLD,True)]),
    text(0.9,1.35,6.4,1.5,[P('COSAN',80,CREAM,True,'display')]),
    rect(0.98,2.92,1.6,0.05,fill=GOLD,radius=0),
    text(0.95,3.12,6.0,0.5,[P('Designed for a Better Shopping Experience.',18,GOLDSOFT)]),
    text(0.95,3.62,6.0,0.4,[P('A Modern E-Commerce Platform',15,DARKMUTED)]),
    text(0.95,4.35,6.0,1.4,[P('A footwear store and a professional management console,',12.5,DARKMUTED),P('built as one secure, coherent system.',12.5,DARKMUTED)]),
    text(0.95,6.55,6.0,0.3,[P('COSMAN · 2026',11,MUTED)]),
    rect(7.55,1.15,5.05,3.30,fill=CHAR,line=GOLD,lw=1.5,radius=0.05),
    image(7.68,1.28,4.79,3.04,os.path.join(ASSETS,'ui_storefront.png')),
    text(7.55,4.62,5.05,0.35,[P('Storefront preview — conceptual visual',10,MUTED,align='center')]),
]})

# 2 — Vision
SLIDES.append({'bg':CREAM,'notes':"Explain the idea: one platform behind both the shopping experience and store operations. The vision is coherence — customers see a calm, consistent store, and the team manages it without scattered tools. Avoid market claims; this is a design vision.",'els':[
    *header('01 — THE VISION','A modern store, built as one system.'),
    text(0.9,2.05,6.1,1.9,[
        P('COSAN is a footwear e-commerce platform: a refined storefront for customers and a professional console for the team running the store.',14,INK,space=6),
        P('The goal is a shopping experience that feels effortless — and store management that stays clear, so the experience holds together from browsing to delivery.',14,INK,space=6)]),
    *card(7.25,2.0,5.15,1.35,'Customer experience','Discover, choose and check out in a few clear steps.',accent=GOLD),
    *card(7.25,3.5,5.15,1.35,'Store operations','Products, stock, orders and customers in one place.',accent=GOLD),
    *card(7.25,5.0,5.15,1.35,'One system','A single, secure platform behind both sides of the store.',accent=GOLD),
]})

# 3 — Problem
SLIDES.append({'bg':CHAR,'notes':"These are design problems COSAN addresses, not proven market statistics. Keep it grounded: scattered product data, unclear stock, uneven shopping experience, limited performance visibility, and repetitive admin work.",'els':[
    *header('02 — THE PROBLEM','Store management is often scattered.',dark=True),
    text(0.9,1.95,8.0,0.6,[P('COSAN addresses five everyday design problems — not claims about the market.',13,DARKMUTED)]),
    *card(0.9,2.7,3.75,1.7,'Disorganized products','Product data spread across tools and spreadsheets.',dark=True),
    *card(4.85,2.7,3.75,1.7,'Unclear inventory','Stock that is hard to see and easy to lose track of.',dark=True),
    *card(8.8,2.7,3.75,1.7,'Uneven experience','A shopping journey that feels inconsistent page to page.',dark=True),
    *card(0.9,4.6,3.75,1.7,'Low visibility','Little clear insight into orders and store performance.',dark=True),
    *card(4.85,4.6,3.75,1.7,'Manual admin','Repetitive, error-prone day-to-day store operations.',dark=True),
]})

# 4 — Solution
SLIDES.append({'bg':CREAM,'notes':"This slide shows how the pieces fit. The storefront and the admin console are two faces of the same platform. Everything runs through one secure API and one database, which is what keeps data consistent.",'els':[
    *header('03 — THE SOLUTION','One platform, two experiences.'),
    text(0.9,1.9,4.0,0.35,[P('CUSTOMERS',11,GOLD,True)]),
    text(0.9,2.2,4.0,1.4,[P('Browse, choose,',22,INK,True,'display'),P('check out.',22,INK,True,'display')]),
    text(0.9,3.6,3.9,1.2,[P('A calm storefront: catalogue, product pages, cart, checkout and account.',12,MUTED)]),
    text(9.4,1.9,3.2,0.35,[P('STORE TEAM',11,GOLD,True)]),
    text(9.4,2.2,3.2,1.4,[P('Manage the',22,INK,True,'display'),P('whole store.',22,INK,True,'display')]),
    text(9.4,3.6,3.2,1.2,[P('A dashboard for products, stock, orders and customers.',12,MUTED)]),
    rect(4.95,1.75,3.45,4.4,fill=INK,radius=0.09),
    text(4.95,1.95,3.45,0.5,[P('COSAN PLATFORM',11,GOLD,True,align='center')]),
    text(4.95,2.3,3.45,0.5,[P('Secure REST API',15,CREAM,True,align='center')]),
    *[text(5.15,2.95+i*0.52,3.05,0.4,[P(n,12.5,CREAM)]) for i,n in enumerate(['Storefront','Product catalogue','Shopping cart','Checkout (COD)','Customer accounts','Order management','Admin dashboard'])],
    line(4.1,3.9,4.9,3.9,color=GOLD,lw=2), line(8.45,3.9,9.35,3.9,color=GOLD,lw=2),
    *footer(4),
]})

# 5 — Customer experience
_steps=['Discover','Product details','Add to cart','Checkout','Place order']
_els=[*header('04 — CUSTOMER EXPERIENCE','A clear path from discovery to order.')]
for i,s in enumerate(_steps):
    x=0.9+i*2.5
    _els.append(rect(x,1.9,2.15,0.78,fill=WHITE,line=LINE,radius=0.12))
    _els.append(text(x,1.98,2.15,0.62,[P(s,11.5,INK,True,align='center')],valign='middle'))
    if i<4: _els.append(line(x+2.17,2.29,x+2.5,2.29,color=GOLD,lw=1.5))
_els += [
    rect(0.9,3.0,6.2,3.85,fill=WHITE,line=LINE,radius=0.05),
    image(0.98,3.08,6.04,3.69,os.path.join(ASSETS,'ui_storefront.png')),
    text(7.35,2.95,5.0,0.35,[P('CUSTOMER PAGES',11,GOLD,True)]),
    *[text(7.35,3.35+i*0.44,5.0,0.4,[P(n,13,INK)]) for i,n in enumerate(['Home and featured products','Shop with search and filters','Product details and variants','Cart and checkout','Account and order history'])],
    text(7.35,5.9,5.0,0.9,[P('Storefront shown as a conceptual visual; the live interface uses the same COSMAN design system.',10.5,MUTED)]),
    *footer(5)]
SLIDES.append({'bg':CREAM,'notes':"Walk the five steps. Emphasise clarity: each step is a real page in the app. Note the storefront image is a conceptual visual, not a live screenshot.",'els':_els})

# 6 — Product management
_feats=['Create products with rich descriptions','Prices in MAD, with optional compare-at','Categories and collections','Size and colour variants','Stock per variant','Multiple product images','Active / inactive status']
_els=[*header('05 — PRODUCT MANAGEMENT','A complete product workflow.')]
for i,f in enumerate(_feats):
    y=2.05+i*0.62
    _els.append(rect(0.95,y+0.08,0.12,0.12,fill=GOLD,radius=0.06))
    _els.append(text(1.2,y,5.4,0.4,[P(f,13,INK)]))
_els += [
    rect(7.15,1.95,5.3,3.1,fill=WHITE,line=LINE,radius=0.05),
    image(7.23,2.03,5.14,3.0,os.path.join(ASSETS,'ui_products.png')),
    text(7.15,5.2,5.3,0.35,[P('Admin product list — conceptual visual',10,MUTED,align='center')]),
    text(7.15,5.7,5.3,1.0,[P('Stock is tracked per variant; the list shows a combined stock figure and status.',11,MUTED)]),
    *footer(6)]
SLIDES.append({'bg':CREAM,'notes':"Product management is end-to-end: create, edit, categorise, add variants and stock, and attach multiple images. Prices are in MAD. The list view supports search, filters and pagination.",'els':_els})

# 7 — Admin dashboard
_secs=[('Overview','Implemented'),('Products','Implemented'),('Categories','Implemented'),('Orders','Implemented'),('Customers','Implemented'),('Inventory','Implemented'),('Discounts','Implemented'),('Analytics','Implemented'),('Admin Users','Implemented'),('Store Settings','Limited')]
_els=[*header('06 — THE ADMIN DASHBOARD','One console for the whole store.',dark=True),
      rect(0.9,1.8,7.35,4.3,fill='#0E0D0B',line=GOLD,lw=1.2,radius=0.05),
      image(0.98,1.88,7.19,4.14,os.path.join(ASSETS,'ui_admin.png')),
      text(0.9,6.2,7.35,0.3,[P('Admin overview — conceptual visual',10,MUTED)]),
      text(8.55,1.8,4.0,0.35,[P('10 SECTIONS',11,GOLD,True)])]
for i,(s,st) in enumerate(_secs):
    col=i//5; row=i%5
    x=8.55+col*2.05; y=2.25+row*0.78
    _els.append(rect(x,y,1.95,0.62,fill=CHAR,radius=0.10))
    _els.append(rect(x+0.14,y+0.24,0.12,0.12,fill=(GOLD if st=='Implemented' else MUTED),radius=0.06))
    _els.append(text(x+0.34,y+0.05,1.55,0.5,[P(s,9.5,CREAM,True)]))
    _els.append(text(x+0.34,y+0.33,1.55,0.25,[P(st,8,DARKMUTED)]))
_els += [text(8.55,6.2,4.0,0.4,[P('Store Settings has no backend model yet.',9.5,DARKMUTED)]), *footer(7,dark=True)]
SLIDES.append({'bg':CHAR,'notes':"This is the centrepiece. Nine sections are implemented against the real backend. Store Settings is honestly marked as limited because there is no settings model yet. The overview uses live data: revenue, orders, customers, products, pending orders, a sales chart and best sellers.",'els':_els})

# 8 — Image management
_pipe=['Admin UI','COSAN API','Validation','Cloudinary','Image URL','PostgreSQL']
_els=[*header('07 — PRODUCT IMAGES','Real uploads, securely handled.')]
for i,s in enumerate(_pipe):
    x=0.9+i*2.08
    _els.append(rect(x,1.85,1.82,0.72,fill=(INK if i==2 or i==3 else WHITE),line=(None if i in(2,3) else LINE),radius=0.12))
    _els.append(text(x,1.9,1.82,0.62,[P(s,10.5,(CREAM if i in(2,3) else INK),True,align='center')],valign='middle'))
    if i<5: _els.append(line(x+1.84,2.21,x+2.06,2.21,color=GOLD,lw=1.4))
_els += [
    rect(0.9,2.95,5.5,3.5,fill=WHITE,line=LINE,radius=0.05),
    image(0.98,3.03,5.34,3.34,os.path.join(ASSETS,'ui_upload.png')),
    text(0.9,6.5,5.5,0.3,[P('Upload form — conceptual visual',10,MUTED)]),
    text(6.75,2.95,5.7,0.35,[P('WHAT THE ADMIN GETS',11,GOLD,True)]),
    *[text(6.75,3.35+i*0.4,5.7,0.4,[P(n,12,INK)]) for i,n in enumerate(['Drag-and-drop, multiple images','Instant previews, remove or reorder','JPG · PNG · WebP, up to 5 MB each','MIME and real file-content checks','Server-side credentials only','Image URL saved on the product'])] ,
    rect(6.75,5.95,5.7,0.95,fill='#FBF6EA',line=GOLD,lw=1,radius=0.08),
    text(6.95,6.03,5.3,0.8,[P('Status: the Cloudinary integration exists in code. Real end-to-end uploads still require credentials and live testing.',9.5,INK)]),
    *footer(8)]
SLIDES.append({'bg':CREAM,'notes':"Explain the pipeline: the browser sends files to our API, which validates type and real content, then uploads to Cloudinary with server-side keys. Only the resulting URL is stored. Be precise: this is implemented but not yet verified with real credentials.",'els':_els})

# 9 — Tech stack
_groups=[('Frontend',['HTML','CSS','JavaScript']),('Backend',['Node.js','Express.js']),('Database',['PostgreSQL','Prisma ORM']),
         ('Cache & limits',['Redis']),('Integrations',['Cloudinary','REST API']),('Testing',['Jest','Supertest'])]
_els=[*header('08 — TECHNOLOGY STACK','Chosen for clarity and control.',dark=True)]
for i,(g,items) in enumerate(_groups):
    col=i%3; row=i//3
    x=0.9+col*3.72; y=1.9+row*2.45
    _els.append(rect(x,y,3.45,2.1,fill=CHAR,radius=0.09))
    _els.append(rect(x+0.28,y+0.28,0.10,0.10,fill=GOLD,radius=0.05))
    _els.append(text(x+0.5,y+0.16,2.8,0.4,[P(g,14,CREAM,True)]))
    for j,it in enumerate(items): _els.append(text(x+0.3,y+0.72+j*0.4,3.0,0.35,[P(it,12,DARKMUTED)]))
_els += [text(0.9,6.55,11.5,0.3,[P('No frontend framework and no build step — the storefront stays fast and simple to maintain.',10.5,MUTED)]), *footer(9,dark=True)]
SLIDES.append({'bg':CHAR,'notes':"Read the stack top to bottom. Emphasise the deliberate choice: vanilla frontend, a focused Express API, PostgreSQL with Prisma, Redis for rate limiting, Cloudinary for images, Jest and Supertest for testing. Do not list tools that are not actually used.",'els':_els})

# 10 — Architecture
def _flow(y,label,fill=WHITE,fg=INK,w=7.0,x=3.17,h=0.62):
    return [rect(x,y,w,h,fill=fill,line=(None if fill==INK else LINE),radius=0.10),
            text(x,y,w,h,[P(label,12,(CREAM if fill==INK else fg),True,align='center')],valign='middle')]
_els=[*header('09 — SYSTEM ARCHITECTURE','How a request travels.')]
_els+=_flow(1.7,'Customer  ·  Admin',w=3.0,x=5.17)
_els.append(line(6.67,2.32,6.67,2.55,color=GOLD,lw=1.6))
_els+=_flow(2.55,'Frontend — vanilla HTML · CSS · JavaScript')
_els.append(line(6.67,3.17,6.67,3.4,color=GOLD,lw=1.6))
_els+=_flow(3.4,'REST API — Express  ·  Authentication & Authorization',fill=INK)
_els.append(line(6.67,4.02,6.67,4.25,color=GOLD,lw=1.6))
_els+=_flow(4.25,'Backend services — products · orders · cart · uploads',w=8.2,x=2.57)
for bx,lab,desc in [(1.15,'PostgreSQL','Structured data'),(5.05,'Redis','Rate limiting'),(8.95,'Cloudinary','Image storage')]:
    _els.append(line(6.67,4.87,bx+1.6,5.25,color=GOLD,lw=1.2))
    _els.append(rect(bx,5.25,3.2,0.62,fill=WHITE,line=LINE,radius=0.10))
    _els.append(text(bx,5.3,3.2,0.5,[P(lab,11.5,INK,True,align='center')],valign='middle'))
    _els.append(text(bx,5.95,3.2,0.3,[P(lab2,9.5,MUTED,align='center')]) if False else text(bx,5.95,3.2,0.3,[P(desc,9.5,MUTED,align='center')]))
_els += [*footer(10)]
SLIDES.append({'bg':CREAM,'notes':"Follow one request down the diagram. The frontend talks only to the API. The API authenticates, authorises and validates, then services read and write PostgreSQL, use Redis for rate limiting, and send images to Cloudinary. Each layer has one clear responsibility.",'els':_els})

# 11 — Security
_sec=[('Argon2id hashing','Passwords stored with a modern memory-hard hash.'),('Role-based access','Admin routes require the ADMIN role server-side.'),('CSRF protection','Double-submit token on unsafe requests.'),('Origin validation','Strict CORS allowlist; no wildcard in production.'),('Rate limiting','Redis-backed limits in production.'),('Input validation','Zod schemas validate every request.'),('Upload validation','MIME type and real file-content checks.'),('Audit logging','Security-relevant actions recorded, secrets scrubbed.'),('Payment gating','Disabled providers rejected by the backend.')]
_els=[*header('10 — SECURITY BY DESIGN','Protection at every layer.',dark=True)]
for i,(t,dd) in enumerate(_sec):
    col=i%3; row=i//3; x=0.9+col*3.72; y=1.85+row*1.5
    _els.append(rect(x,y,3.45,1.3,fill=CHAR,radius=0.09))
    _els.append(rect(x+0.26,y+0.26,0.10,0.10,fill=GOLD,radius=0.05))
    _els.append(text(x+0.48,y+0.15,2.85,0.35,[P(t,12.5,CREAM,True)]))
    _els.append(text(x+0.28,y+0.55,2.95,0.7,[P(dd,9.5,DARKMUTED)]))
_els += [text(0.9,6.55,11.5,0.3,[P('Security is treated as a requirement, not an add-on. This is not a claim of perfect security or external certification.',10.5,MUTED)]), *footer(11,dark=True)]
SLIDES.append({'bg':CHAR,'notes':"Each control is implemented in the codebase. Be measured: we do not claim perfect security or any certification. The point is defence in depth, with the server always the authority.",'els':_els})

# 12 — Testing
_els=[*header('11 — TESTING & QUALITY','Verified with an automated suite.'),
      rect(0.9,1.9,3.5,1.5,fill=WHITE,line=LINE,radius=0.09), text(1.1,2.0,3.1,0.75,[P('160',40,INK,True,'display')]), text(1.1,2.75,3.1,0.4,[P('tests passed',12,MUTED)]),
      rect(4.6,1.9,3.5,1.5,fill=WHITE,line=LINE,radius=0.09), text(4.8,2.0,3.1,0.75,[P('0',40,GOLD,True,'display')]), text(4.8,2.75,3.1,0.4,[P('failed',12,MUTED)]),
      rect(8.3,1.9,3.5,1.5,fill=WHITE,line=LINE,radius=0.09), text(8.5,2.0,3.1,0.75,[P('1',40,INK,True,'display')]), text(8.5,2.75,3.1,0.4,[P('skipped',12,MUTED)]),
      text(0.9,3.75,5.6,0.35,[P('WHAT THE SUITE COVERS',11,GOLD,True)]),
      *[text(0.9,4.15+i*0.4,5.6,0.4,[P(n,11.5,INK)]) for i,n in enumerate(['Authentication, RBAC and CSRF','Orders, pricing and inventory','Product and admin endpoints','Currency precision and payments gating','Image upload service (mocked Cloudinary)'])],
      rect(6.9,3.7,5.4,2.35,fill='#FBF6EA',line=GOLD,lw=1,radius=0.08),
      text(7.1,3.8,5.0,0.35,[P('UNIT VS INTEGRATION VS LIVE',10.5,GOLD,True)]),
      text(7.1,4.15,5.0,1.8,[P('Unit tests check logic in isolation. Integration tests exercise the API end to end. Live external-service tests run against real providers.',10,INK,space=4),P('Not yet run: real Cloudinary uploads and any real payment transaction.',10,INK)])
      ,*footer(12)]
SLIDES.append({'bg':CREAM,'notes':"State the verified numbers: 160 passed, 0 failed, 1 skipped. Explain the three test levels. Be transparent that live Cloudinary and payment-provider tests have not run.",'els':_els})

# 13 — Status
_els=[*header('12 — CURRENT STATUS','Honest about what is ready.')]
def _col(x,title,items,dot):
    out=[text(x,1.95,3.5,0.35,[P(title,12,GOLD,True)])]
    for i,it in enumerate(items):
        out.append(rect(x,2.4+i*0.62,0.10,0.10,fill=dot,radius=0.05))
        out.append(text(x+0.24,2.3+i*0.62,3.2,0.6,[P(it,11,INK)]))
    return out
_els+=_col(0.9,'IMPLEMENTED & TESTED',['Storefront and catalogue','Cart and COD checkout','Customer accounts','Admin dashboard (9 sections)','Product CRUD and variants','Image upload API (unit-tested)'],GOLD)
_els+=_col(4.75,'REQUIRES CONFIGURATION',['Cloudinary live uploads','Email / SMTP delivery','Hosting and staging services','Domain, TLS and secrets'],'#C08A2E')
_els+=_col(8.6,'PLANNED / LIMITED',['Store Settings model','Image public-ID cleanup','Real product photography','Payment providers (disabled)','Production launch'],MUTED)
_els+=[text(0.9,6.35,11.5,0.3,[P('COSAN is not publicly launched. No deployment, purchases or live payments have been made.',10.5,MUTED)]),*footer(13)]
SLIDES.append({'bg':CREAM,'notes':"This is the trust slide. Three honest buckets: done and tested, needs configuration, and planned. Never imply the store is live. COD is the only enabled payment method today.",'els':_els})

# 14 — Roadmap + conclusion
_phases=['Complete admin dashboard','Finish image storage & testing','Configure staging infrastructure','Complete integration testing','Deploy the staging environment','Production preparation & launch']
_els=[*header('13 — ROADMAP','From staging to launch.',dark=True)]
for i,ph in enumerate(_phases):
    x=0.9+i*2.06
    _els.append(rect(x,1.95,1.88,1.55,fill=CHAR,radius=0.09))
    _els.append(text(x+0.16,2.05,1.6,0.3,[P('PHASE %d'%(i+1),9,GOLD,True)]))
    _els.append(text(x+0.16,2.35,1.6,1.05,[P(ph,10.5,CREAM,True)]))
    if i<5: _els.append(line(x+1.9,2.72,x+2.04,2.72,color=GOLD,lw=1.4))
_els += [rect(0.9,4.35,11.55,0.04,fill=GOLD,radius=0),
         text(0.9,4.75,11.5,0.6,[P('COSAN',34,CREAM,True,'display')]),
         text(0.9,5.45,11.5,0.5,[P('Building a Better Digital Shopping Experience.',18,GOLDSOFT)]),
         text(0.9,6.15,11.5,0.5,[P('Thank you.',13,DARKMUTED)]),
         *footer(14,dark=True)]
SLIDES.append({'bg':CHAR,'notes':"Close with the roadmap: the admin dashboard and image work are nearly complete; then staging, integration testing, deployment and launch. End on the tagline. Invite questions.",'els':_els})

def _wrap(slides):
    out=[]
    for sd in slides:
        els=[]
        for el in sd['els']:
            if el['t']=='text':
                new=[]
                for para in el['paras']:
                    factor=0.56 if para['bold'] else 0.54
                    if para['font']=='display': factor=0.52
                    maxchars=max(6,int((el['w']-2*el['pad'])*72.0/(para['size']*factor)))
                    words=para['text'].split(); line=''; first=True
                    for w in words:
                        cand=(line+' '+w).strip()
                        if len(cand)>maxchars and line:
                            np=dict(para); np['text']=line; np['space']=para['space'] if first else 0
                            new.append(np); first=False; line=w
                        else: line=cand
                    np=dict(para); np['text']=line; np['space']=para['space'] if first else 0
                    new.append(np)
                el=dict(el); el['paras']=new
            els.append(el)
        out.append({**sd,'els':els})
    return out

SLIDES=_wrap(SLIDES)

def build():
    build_assets()
    base=os.path.dirname(__file__)
    render_pptx(SLIDES,os.path.join(base,'COSAN_Presentation.pptx'))
    render_pdf(SLIDES,os.path.join(base,'COSAN_Presentation.pdf'))
    print('slides:',len(SLIDES))

if __name__=='__main__':
    build()
