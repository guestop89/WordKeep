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
// SVG paint servers need distinct IDs when a theme also appears in the gallery.
let gradientId = 0;
function gradient(svg, colors, vertical = true) {
  const id = 'sky-' + ++gradientId;
  const g = append(svg, 'linearGradient', {id, x2:vertical ? 0 : 1, y2:vertical ? 1 : 0});
  colors.forEach(([color,opacity=1], i) => append(g, 'stop', {
    offset:i/(colors.length-1), 'stop-color':color, 'stop-opacity':opacity
  }));
  return 'url(#'+id+')';
}

function aurora(svg) {
  const skyGlow=gradient(svg,[['#06092a',.6],['#24368b',.5],['#49dcca',.5],['#0e1c38',.2]]);
  path(svg,'M0 0H640V360H0Z',skyGlow);
  for(let i=1;i<=88;i++) disk(svg,(i*157)%640,(i*i*31)%182, i%6 ? .82 : 1.65,'#d7fcff',.4+(i%6)/11);
  const curtain=append(svg,'g',{class:'curtain'});
  for(const [color,y,phase] of [['#9776ff',83,2],['#52ffed',111,0],['#68ffc0',146,.42]]) {
    const paint=gradient(svg,[[color,0],[color,.09],[color,.52]]);
    const points=[];
    for(let i=-40;i<=680;i+=4) {
      const bottom=y+Math.sin(i/77+phase)*42 + Math.sin(i/31+phase)*9;
      points.push(i+' '+bottom.toFixed(1));
    }
    path(curtain,'M-40 -35H680V-34L'+points.reverse().join(' ')+'Z',paint);
    path(curtain,'M'+points.join(' '),'none',color,1).setAttribute('opacity',.55);
  }
  const beams=append(curtain,'g',{opacity:.34});
  const ray=gradient(svg,[['#c4fff9',0],['#98ffdd',.6]]);
  let ribbons='';
  for(let i=0;i<670;i+=5) {
    const y=141+Math.sin(i/77+.42)*42+Math.sin(i/31+.42)*9;
    ribbons+='M'+i+' '+y.toFixed(1)+'l14 -'+(48+i*7%74)+'h2Z';
  }
  path(beams,ribbons,ray);
  path(svg,'M0 218 79 141 132 190 164 161 268 238 416 222 482 181 518 208 588 130 640 191 V278H0Z','#244266');
  path(svg,'M0 218 79 141 132 190 87 166 75 180 72 161 42 204 45 183 Z M164 161 204 191 168 178 165 186 157 173 132 190 Z M524 202 588 130 640 191 600 164 592 181 577 157 562 183 559 176Z','#a0e3fa');
  path(svg,'M0 197 61 226 152 184 206 223 318 264 476 217 529 229 590 183 640 203V277H0Z','#122441');
  path(svg,'M0 248 Q97 242 192 249 T640 242 V360H0Z',gradient(svg,[['#428baf'],['#1a4c73'],['#111631']]));
  const ice=append(svg,'g',{class:'ice-light'});
  for(let i=0;i<25;i++){
    const y=251+i*3, x=68+(i*29)%80;
    path(ice,'M'+x+' '+y+'h'+(32+i*13%76)+'m290 0h'+(28+i*15%58),'none',i%3?'#5bfdde':'#a7acff',1.8);
  }
  path(svg,'M0 228 86 256 193 285 56 303 220 360H0Z M640 215 580 258 489 270 569 279 442 330 388 360H640Z','#07172e');
  path(svg,'M0 222 86 256 193 285 87 267Z M640 215 581 265 489 270 581 255Z','#8fceee');
}

function kyoto(svg) {
  sky(svg, 504, 114, '#ffd49b');
  path(svg,'M0 152Q56 162 178 138L107 158 218 155Q133 179 0 165Z M444 144L516 137 586 127 554 138 640 134V142Z','#ee8471', 'none').setAttribute('opacity',.45);
  path(svg,'M0 183 104 207 163 186 269 224 394 213 469 167 509 187 595 143 640 162V360H0Z','#873039');
  path(svg,'M0 223 95 182 224 229 344 253 455 212 529 229 640 176V360H0Z','#4b1929');
  // Five curved rooflines and the gilded finial of a pagoda.
  const tower=append(svg,'g',{transform:'translate(520 142)'});
  path(tower,'M0 9V-49','none','#301528',3);
  for(let j=0;j<6;j++) disk(tower,0,-34+j*5,2+j*.64,'#471628');
  for(let i=0;i<5;i++){
    const floor=append(tower,'g',{transform:'translate(0 '+(i*25)+') scale('+(1+i*.11)+' 1)'});
    path(floor,'M-20 12H20V38H-20Z','#401420');
    for(let w=-16;w<=14;w+=6)path(floor,'M'+w+' 20h3v7h-3Z',w%4?'#ff8b47':'#ffce87');
    path(floor,'M0 -6 Q-21 12 -46 7 Q-36 19 -29 20 H29 Q36 19 46 7 Q21 12 0 -6Z','#210f1b');
    path(floor,'M-46 7 Q-26 16 0 14 Q26 16 46 7','none','#e98857',1.2);
  }
  const gate=append(svg,'g',{transform:'translate(106 125)'});
  path(gate,'M-51 -6H-33L-39 156H-61Z M51 -6H33L39 156H61Z','#ed5140');
  path(gate,'M-51 -6H-46L-55 156H-61Z M51 -6H46L55 156H61Z','#91202b');
  path(gate,'M-78 -17 Q0 -2 78 -17L70 0Q0 14-70 0Z M-69 27H69V36H-69Z','#ff6640');
  path(gate,'M-84 -27Q0 -10 84 -27L80 -14Q0 0-80 -14Z M-9 5H9V30H-9Z','#230f18');
  path(gate,'M-7 6H7V27H-7Z','none','#ffc675');
  path(gate,'M-67 36Q0 72 67 36','none','#f9b062',1.2);
  for (const x of [-25,25]) {
    const g=append(gate,'g',{transform:'translate('+x+' 52)'});
    const lamp=append(g,'g',{class:'lantern'});
    disk(lamp,0,15,28,'#ff912a',.12);
    disk(lamp,0,15,18,'#ff9324',.24);
    path(lamp,'M0 0V6M0 26V38','none','#ffd485',2);
    append(lamp,'rect',{x:-8,y:5,width:16,height:22,rx:7,fill:'#ffaf43',stroke:'#ff512f','stroke-width':3});
    path(lamp,'M-6 4H6 M-6 28H6','none','#391a24',4);
  }
  path(svg,'M0 247 Q105 230 193 265 T420 270 Q560 237 640 256V360H0Z','#210e1a');
  path(svg,'M59 258H156L207 360H-13Z','#56202a');
  for(let n=0;n<9;n++)path(svg,'M'+(58-n*6)+' '+(259+n*10)+'h'+(99+n*11),'none','#de6040',2);
  const leaves=append(svg,'g',{class:'maples'});
  for (let i=0;i<19;i++) {
    const leaf=path(leaves,'M0 -9 2 -3 7 -6 5 0 10 1 4 5 0 4 -1 9 -2 4 -8 3 -5 -1 -7 -6 -2 -3Z',i%3?'#fa6439':'#ffbb53');
    leaf.setAttribute('transform','translate('+(i*197%640)+' '+(48+i*31%210)+') rotate('+(i*51)+') scale('+(i%3*.25+.43)+')');
  }
}

function neon(svg) {
  const sunset=gradient(svg,[['#ffdf89'],['#ff7688'],['#f939b4']]);
  for (const radius of [108,89,75]) disk(svg,145,132,radius,'#fb339d',.08);
  disk(svg,145,132,68,sunset);
  for(let i=0;i<8;i++){
    const y=122+i*10;
    const r=Math.sqrt(68**2-(y-132)**2);
    path(svg,'M'+(145-r)+' '+y+'h'+(r*2),'none','#57217a',1+i*.82);
  }
  path(svg,'M0 157 65 193 182 156 283 215 436 144 496 191 567 143 640 169V260H0Z','#432779','#b965ef',1.5);
  for(let layer=0;layer<2;layer++){
    const city=append(svg,'g',{fill:layer?'#100e29':'#291548'});
    let cyan='', pink='';
    for(let x=0;x<640;x+=layer?29:19){
      const h=21+(x*97+layer*7)%91 + (x>455&&x<590?38:0);
      const y=249-h, w=layer?26:17;
      append(city,'rect',{x,y,width:w,height:h});
      path(city,'M'+x+' '+(y+19)+'v-19h'+w,'none',x%3?'#9961ff':'#fa62ca',1);
      if(!layer)continue;
      for(let j=0;j<Math.floor(h/10);j++) {
        const d='M'+(x+3)+' '+(y+6+j*9)+'h'+(j%3===0?13:5);
        if((x+j)%4===0)cyan+=d;
        if((x+j)%5===0)pink+=d;
      }
    }
    path(city,cyan,'none','#5edfff',2);
    path(city,pink,'none','#fd69c3',2);
  }
  path(svg,'M512 250V111H526V83H534V46H537V83H546V109H559V250Z','#151030','#ec62e6',2);
  path(svg,'M518 240V119M525 240V119M532 240V119M539 240V119M546 240V119M553 240V119','none','#5ddcfe',2);
  const beacon=append(svg,'g',{class:'beacon'});
  for(const r of [17,9,3])disk(beacon,535,46,r,'#ff78ea',r===3?1:.22);
  path(svg,'M0 249H640V360H0Z',gradient(svg,[['#7c217f'],['#280f45'],['#0f1028']]));
  const grid=append(svg,'g',{opacity:.68});
  for(let i=-18;i<=18;i++)path(grid,'M'+(320+i*13)+' 250L'+(320+i*72)+' 360','none','#cb65fc',1.3);
  for(const y of [249,253,260,271,288,315,354]) path(grid,'M0 '+y+'h640','none','#ff75d9',1.5);
  const train=append(svg,'g',{class:'light-rail'});
  path(train,'M10 222H195L219 226 195 228H10Z',gradient(svg,[['#ff60fa',0],['#ff50e5'],['#93ffff']],false));
  disk(train,212,226,3,'white');
}

export function landscape(id) {
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 640 360');
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('aria-hidden','true');
  ({ember:dunes, ocean, graphite:deco, aurora, kyoto, neon})[id](svg);
  return svg;
}
