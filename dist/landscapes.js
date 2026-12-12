// Fixed local artwork. Share the same geometry between the picker and the full scene.
const ns = 'http://www.w3.org/2000/svg';
function append(parent, tag, attrs) {
  const shape = document.createElementNS(ns, tag);
  for (const [k,v] of Object.entries(attrs)) shape.setAttribute(k, v);
  parent.append(shape);
  return shape;
}
function path(g, d, fill, stroke = 'none', width = 1) {
  return append(g, 'path', {d, fill, stroke, 'stroke-width':width});
}
function disk(g, cx, cy, r, fill, opacity = 1) {
  append(g, 'circle', {cx,cy,r,fill,opacity});
}
function sky(svg, x, y, color) {
  for (const r of [78,54,40]) disk(svg,x,y,r,color,.055);
  disk(svg,x,y,32,color,.93);
  const lights = append(svg, 'g', {class:'drift'});
  for(let i=1;i<=38;i++) {
    disk(lights,(i*157)%640,(i*83)%168+14, i%4 ? .95 : 1.65,color,.35+(i%6)/10);
  }
}
function dunes(svg) {
  sky(svg, 511, 119, '#ffcb90');
  path(svg,'M0 151 Q76 144 159 203 T385 213 Q493 138 640 139 V360 H0Z','#934852');
  path(svg,'M0 186 Q93 240 284 219 T504 182 Q594 166 640 199 V360 H0Z','#b85b4a','#f7a16d');
  path(svg,'M0 104 Q102 109 211 227 T640 241 V360 H0Z','#673748','#ed916e');
  path(svg,'M640 177 C505 190 326 307 0 241 L0 360 H640Z','#73394b','#fbc187',2);
  path(svg,'M640 177 Q503 238 470 315 L640 343Z','#592e44');
  path(svg,'M0 199 Q115 222 234 286 T640 283 V360 H0Z','#42263d','#e58367');
  for(let i=0;i<8;i++) {
    const d = 'M0 '+(218+i*9)+' Q128 '+(246+i*6)+' 205 '+(294+i*8)+' T640 310';
    path(svg,d,'none','#a45458',.85);
  }
  path(svg,'M640 241 C503 233 376 357 0 310 V360 H640Z','#2e2035','#ac5e60');
  // The wings pivot independently of the flock's flight.
  const flock=append(svg,'g',{class:'flock'});
  for (const [x,y,s] of [[85,99,1],[117,83,.65],[134,108,.5]]) {
    const bird = append(flock,'g',{transform:'translate('+x+' '+y+') scale('+s+')'});
    path(bird,'M-13 -4 Q-4 -5 0 1 Q4 -8 16 -9 Q7 -7 0 5Z','#ffd1ad');
  }
  for(const [x,y] of [[41,161],[438,201]]) {
    const bank=append(svg,'g',{transform:'translate('+x+' '+y+')'});
    const dust=append(bank,'g',{class:x>400?'sand sunset':'sand',opacity:0});
    for(let i=1;i<=17;i++)disk(dust,i*8,Math.sin(i/6)*-32+(i*19)%28,i%3*.55+1,'#ffd9a8',.8);
    path(dust,'M-42 12 Q31 -6 99 0 Q38 -2 -42 12Z','#ffd4aa');
    path(dust,'M0 -3 Q50 -21 135 -4 Q54 -18 0 -3Z','#ffb17a');
  }
}
function ocean(svg) {
  sky(svg, 137, 108, '#b7ebff');
  path(svg, 'M0 167 L93 161 L220 170 L640 140 V360 H0Z','#194787');
  // Break the moon's reflection into small ripples.
  const wake = append(svg,'g',{class:'drift'});
  for(let i=0;i<15;i++){
    const cx=135+Math.sin(i*8)*14, w=8+(i*17)%35;
    path(wake,'M'+(cx-w)+' '+(165+i*4)+'h'+w*2,'none','#78beee',1.8);
  }
  let index=0;
  for(const [d,fill,edge] of [
    ['M-15 178 C120 200 156 264 365 186 S545 35 665 123','#1564a1','#7eddf9'],
    ['M-15 264 Q151 282 357 209 T665 156','#123969','#63a9e3'],
    ['M-15 136 C93 148 110 226 338 243 S553 269 665 205','#114a77','#75cfe1'],
    ['M-15 207 C175 220 144 299 401 262 S536 185 665 190','#112d60','#538fd8'],
    ['M-15 234 C93 218 275 326 407 300 S554 282 665 234','#0b2344','#497cca']
  ]){
    const swell=append(svg,'g',{class:'swell wave-'+index++});
    path(swell,d+' V360 H-15Z',fill,edge,2);
    for(let i=1;i<=4;i++) {
      const curve = path(swell,d,'none',edge,1);
      curve.setAttribute('transform','translate(0 '+(i*i+3*i)+')');
      curve.setAttribute('opacity',.54-i*.09);
    }
  }
  const spray=append(svg,'g',{class:'spray'});
  for(let i=1;i<=17;i++)disk(spray,474+i*9,130-37*Math.sin(i/6)-(i*17)%22,i%3+1,'#a2e8ff',.65);
}
function deco(svg) {
  for(const mirror of [false,true]) {
    const g=append(svg,'g',{transform:mirror?'translate(640 0) scale(-1 1)':'translate(0 0)'});
    for(let i=0;i<10;i++) {
      const x=42+i*10;
      path(g,'M'+x+' 0 V'+(70+i*9)+' l-94 94 v170','none',i%3?'#45464a':'#949496',i%3?1:1.6);
      path(g,'M0 '+(184+i*14)+' L'+(186-i*7)+' 360','none','#646468');
    }
    path(g,'M82 42 V119 L160 197 V267 L65 362','none','#cdc4b1',1.7);
    path(g,'M82 88 l7 15 -7 15 -7 -15Z','#dfd8cc');
    path(g,'M160 180 l9 17 -9 17 -9 -17Z','#151519','#e7dac0',1.5);
    for(const y of [232,242,252]) disk(g,160,y,2,'#d7c8ac');
    // A pin of light traces the engraved channel, followed by two faint tails.
    const spark = append(g,'g',{class:mirror?'filament reverse':'filament', opacity:0});
    for(const [radius,opacity,offset] of [[11,.11,0],[5,.32,0],[2.5,1,0],[1.8,.7,9],[1.2,.5,16]]) {
      disk(spark,0,-offset,radius,'#fff6d8',opacity);
    }
    const lights=append(g,'g',{class:'drift art-glints'});
    for(const [x,y] of [[25,84],[191,133],[113,277],[211,244]])
      path(lights,'M'+x+' '+y+' l2 9 6 2 -6 2 -2 9 -2 -9 -6 -2 6 -2Z','#dbd7cc');
  }
}
export function landscape(id) {
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 640 360');
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('aria-hidden','true');
  ({ember:dunes, ocean, graphite:deco})[id](svg);
  return svg;
}
