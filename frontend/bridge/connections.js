/* Graph-derived logical inspection, not IEC symbols or physical routing. */
(function(root){
'use strict';
const electrical=typeof module!=='undefined'&&module.exports?require('./electrical-design.js'):root.AdigunElectricalDesign;
const PAGE_SIZE=24;
function compare(a,b){const x=Array.from(a),y=Array.from(b);for(let i=0;i<Math.min(x.length,y.length);i++){const d=x[i].codePointAt(0)-y[i].codePointAt(0);if(d)return d;}return x.length-y.length;}
async function compile(graph){
 const value=electrical.graphModel(graph);
 if(value.components.reduce((n,c)=>n+c.terminals.length,0)>32768)throw Error('Connection inspection exceeds terminal budget');
 const links=new Map();for(const wire of value.wires)for(const endpoint of [wire.source,wire.destination]){const key=JSON.stringify([endpoint.component,endpoint.terminal]);if(!links.has(key))links.set(key,[]);links.get(key).push(wire.id);}
 const terminals=[];for(const component of [...value.components].sort((a,b)=>compare(a.id,b.id)))for(const terminal of [...component.terminals].sort(compare)){const wire_ids=(links.get(JSON.stringify([component.id,terminal]))||[]).sort(compare);terminals.push({component:component.id,terminal,status:wire_ids.length?'connected':'open',wire_ids,citation:component.citation});}
 return {graph:value,graph_sha256:await electrical.fingerprint(value),wires:[...value.wires].sort((a,b)=>compare(a.id,b.id)),terminals,pages:Math.max(1,Math.ceil(value.wires.length/PAGE_SIZE))};
}
function xml(value){const text=String(value);for(const char of text){const n=char.codePointAt(0);if(!(char==='\t'||char==='\n'||char==='\r'||n>=0x20&&n<=0xd7ff||n>=0xe000&&n<=0xfffd||n>=0x10000&&n<=0x10ffff))throw Error('Text unsupported by XML 1.0');}return text.replace(/[&<>"'\t\n\r]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;','\t':'&#9;','\n':'&#10;','\r':'&#13;'}[char]));}
function label(value,limit){const chars=Array.from(String(value));return xml(chars.length>limit?chars.slice(0,limit-1).join('')+'…':value);}
function svg(model,page=0,labels={}){
 if(!Number.isInteger(page)||page<0||page>=model.pages)throw Error('Invalid connection page');
 const t={title:'Logical connections',scope:'Declared terminal links only; not physical routing or IEC symbols',source:'Source terminal',destination:'Destination terminal',empty:'No connected wires. Inspect declared terminals separately.',power:'Power',control:'Control',none:'None',...labels};
 const rows=model.wires.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE),height=120+Math.max(1,rows.length)*88;
 const output=[`<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 600 ${height}" width="600" height="${height}" font-family="monospace" font-size="13">`, `<title>AdigunPanel Master · ${xml(model.graph.project)} · ${xml(t.title)}</title>`,`<desc>${xml(t.scope)}</desc>`,`<rect width="600" height="${height}" fill="#ffffff"/>`,`<text x="16" y="24" fill="#102234">${label(model.graph.project,66)}<title>${xml(model.graph.project)}</title></text>`,`<text x="16" y="45">${xml(t.title)} · ${model.graph.revision} · ${page+1}/${model.pages}</text>`,`<text x="16" y="65" font-size="9">SHA-256: ${xml(model.graph_sha256)}</text>`,`<text x="16" y="88">${xml(t.source)}</text>`,`<text x="584" y="88" text-anchor="end">${xml(t.destination)}</text>`];
 for(let index=0;index<rows.length;index++){
  const wire=rows[index],y=116+index*88,source=`${wire.source.component} : ${wire.source.terminal}`,destination=`${wire.destination.component} : ${wire.destination.terminal}`;
  output.push(`<g data-wire-id="${xml(wire.id)}" aria-label="${xml(wire.id+': '+source+' → '+destination)}">`,`<title>${xml(wire.citation.document+' · '+wire.citation.clause+' · '+wire.citation.locator)}</title>`,`<rect x="8" y="${y-17}" width="584" height="78" rx="4" fill="#f3f8fb" stroke="#adc0ce"/>`,`<text x="16" y="${y}" data-component="${xml(wire.source.component)}" data-terminal="${xml(wire.source.terminal)}">${label(source,31)}<title>${xml(source)}</title></text>`,`<text x="584" y="${y+18}" text-anchor="end" data-component="${xml(wire.destination.component)}" data-terminal="${xml(wire.destination.terminal)}">${label(destination,31)}<title>${xml(destination)}</title></text>`,`<line x1="24" y1="${y+28}" x2="576" y2="${y+28}" stroke="${wire.color||'#075e79'}" stroke-width="3"/>`,`<circle cx="24" cy="${y+28}" r="4" fill="#075e79"/><circle cx="576" cy="${y+28}" r="4" fill="#075e79"/>`,`<text x="300" y="${y+49}" text-anchor="middle">${label(`${wire.id} · ${t[wire.role]} · ${wire.contact||t.none} · ${wire.gauge_mm2} mm² ${wire.color||''}`.trim(),68)}<title>${xml(wire.id)}</title></text>`,`</g>`);
 }
 if(!rows.length)output.push(`<text x="16" y="120">${label(t.empty,70)}</text>`);
 output.push('</svg>');return output.join('');
}
const api={compile,svg,PAGE_SIZE};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunConnections=api;
})(globalThis);
