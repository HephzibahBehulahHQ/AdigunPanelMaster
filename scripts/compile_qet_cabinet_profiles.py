"""Derive native front-view linework only for source-matched nominal dimensions.

QET drawings are not physical CAD by default. This deliberately accepts only
WAGO front entries with an exact order-code match and geometry bounds matching
the locally retained dimension record at the source's 2:1 drawing scale.
Depth-axis/ambiguous records remain deferred; no cutouts or pins are inferred.
"""
from pathlib import Path
import hashlib
import json
import math
import xml.etree.ElementTree as ET
import rfc8785

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'catalogue/qelectrotech'
SCALE=.5


def segments(root):
    result=[]
    def poly(points,closed=False):
        if closed and points:points=points+[points[0]]
        for a,b in zip(points,points[1:]):
            if a!=b:result.append((a,b))
    for element in root.findall('./description/*'):
        kind=element.tag;a=element.attrib
        def f(key,default='0'):return float(a.get(key,default))
        if kind in ('text','dynamic_text','input','terminal'):continue
        if kind=='line':
            if any(a.get(k,'none')!='none' for k in ('end1','end2')):raise ValueError('Arrow geometry requires separate validation')
            poly([(f('x1'),f('y1')),(f('x2'),f('y2'))])
        elif kind=='polygon':
            points=[];i=1
            while 'x'+str(i) in a:points.append((f('x'+str(i)),f('y'+str(i))));i+=1
            poly(points,a.get('closed','true')!='false')
        elif kind=='rect':
            if f('rx') or f('ry'):raise ValueError('Rounded rectangle requires separate validation')
            x,y,w,h=[f(k) for k in ('x','y','width','height')]
            poly([(x,y),(x+w,y),(x+w,y+h),(x,y+h)],True)
        elif kind in ('ellipse','circle','arc'):
            x,y=f('x'),f('y');w=f('diameter') if kind=='circle' else f('width');h=w if kind=='circle' else f('height')
            if w<=0 or h<=0:raise ValueError('Invalid source curve')
            start=f('start') if kind=='arc' else 0;angle=f('angle') if kind=='arc' else 360
            if not 0<abs(angle)<=360:raise ValueError('Unsupported source arc')
            radius=max(w,h)*SCALE/2
            step=min(math.radians(5),2*math.acos(max(-1,min(1,1-.02/max(radius,.02)))))
            count=max(4,math.ceil(abs(math.radians(angle))/step))
            if count>4096:raise ValueError('Curve budget exceeded')
            poly([(x+w/2+w/2*math.cos(math.radians(start+angle*i/count)),y+h/2-h/2*math.sin(math.radians(start+angle*i/count))) for i in range(count+1)])
        else:raise ValueError('Unsupported source primitive: '+kind)
    if len(result)<20:raise ValueError('Insufficient detailed geometry')
    if not all(math.isfinite(v) for line in result for point in line for v in point):raise ValueError('Non-finite source geometry')
    return result


def compile_bank(output):
    output=Path(output);output.mkdir(parents=True,exist_ok=True)
    facts=json.loads((ROOT/'catalogue/sources/wago-mapped-terminals.json').read_text())
    facts={p['orderCode']:p for p in facts}
    source=json.loads((BASE/'index.json').read_text())
    accepted=[];deferred=[]
    for entry in source['parts']:
        if 'wago/02_front/' not in entry['path']:continue
        raw=(BASE/'upstream'/entry['path']).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=entry['sha256']:raise ValueError('Source hash mismatch')
        root=ET.fromstring(raw);fields={n.get('name'):n.text for n in root.findall('./elementInformations/elementInformation')}
        code=fields.get('designation','')
        if code not in facts:continue
        record=facts[code]
        try:
            lines=segments(root);points=[p for line in lines for p in line]
            xmin,xmax=min(p[0] for p in points),max(p[0] for p in points)
            ymin,ymax=min(p[1] for p in points),max(p[1] for p in points)
            w,h=(xmax-xmin)*SCALE,(ymax-ymin)*SCALE
            if abs(w-record['widthMm'])>.1 or abs(h-record['heightMm'])>.1:raise ValueError('Source view axes/bounds do not match declared width and height')
            if w>record['widthMm']+.002 or h>record['heightMm']+.002:raise ValueError('Source geometry exceeds nominal native bounds')
            material={'qet_path':entry['path'],'qet_sha256':entry['sha256'],'dimension_record':record,'conversion':'qet-front-linework-v1','converter_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'source_units_per_mm':2}
            identity='APM_DETAIL_'+hashlib.sha256(rfc8785.dumps(material)).hexdigest()[:40]
            native_points=[];lookup={};native_lines=[]
            def point(p):
                value=(round((p[0]-(xmin+xmax)/2)*SCALE,6),round(-(p[1]-(ymin+ymax)/2)*SCALE,6))
                if value not in lookup:lookup[value]=len(native_points);native_points.append({'x':value[0],'y':value[1]})
                return lookup[value]
            for a,b in lines:
                x,y=point(a),point(b)
                if x!=y:native_lines.append({'A':x,'B':y})
            if not 20<=len(native_points)<=10000 or len(native_lines)>20000:raise ValueError('Native geometry budget exceeded')
            body={'version':0,'type':0,'id':identity,'width':record['widthMm'],'height':record['heightMm'],'skin':{'points':native_points,'LOD':[{'zoom':0,'lines':native_lines}]},'adigun_detailed_source':{'source_sha256':entry['sha256'],'identity_material':material,'license':'CC-BY-3.0','source_notice':''.join(root.find('informations').itertext()) if root.find('informations') is not None else 'QElectroTech contributors; see ELEMENTS.LICENSE','geometry':'Illustrative source front linework; not manufacturer-exact CAD','verified_cutouts':False,'verified_terminal_locations':False,'electrical_execution':False}}
            (output/(identity+'.mwc')).write_bytes(rfc8785.dumps(body))
            accepted.append({'id':identity,'file':identity+'.mwc','label':'WAGO '+code,'source_sha256':entry['sha256'],'width':record['widthMm'],'height':record['heightMm'],'source_depth':record['depthMm'],'qet_path':entry['path'],'segments':len(native_lines),'points':len(native_points)})
        except ValueError as error:deferred.append({'order_code':code,'qet_path':entry['path'],'reason':str(error)})
    index={'format':'adigun-detailed-native-index-v1','parts':accepted}
    (output/'native-index.json').write_text(json.dumps(index,indent=2)+'\n')
    report={'source_commit':source['source_commit'],'source_scale':2,'accepted':accepted,'deferred':deferred,'scope':'Illustrative detailed front profiles with matched nominal width/height; no physical terminal, mounting-datum, cutout, 3D or simulation inference.'}
    (output/'conversion-report.json').write_text(json.dumps(report,indent=2)+'\n')
    return report


if __name__=='__main__':
    import sys
    report=compile_bank(Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'.work/qet-cabinet-profiles')
    print(json.dumps({'accepted':len(report['accepted']),'deferred':len(report['deferred']),'scope':report['scope']}))
