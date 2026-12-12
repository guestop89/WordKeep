// Original, self-contained backdrops. No IDs, shared state or external SVG references:
// a swatch, the gate and the current page can all show the same artwork.
function node(parent, name, attributes) {
  const shape = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [attribute, value] of Object.entries(attributes)) shape.setAttribute(attribute, value);
  parent?.append(shape);
  return shape;
}

const group = (parent, attributes) => node(parent, 'g', attributes);
const path = (parent, d, fill, opacity = 1) => node(parent, 'path', {d, fill, opacity});
const dot = (parent, cx, cy, r, fill, opacity = 1) => node(parent, 'circle', {cx, cy, r, fill, opacity});
const line = (parent, d, stroke, width, opacity) =>
  node(parent, 'path', {d, stroke, fill:'none', 'stroke-width':width, 'stroke-linecap':'round', opacity});

function halo(parent, x, y, radius, color) {
  for (const size of [2.4, 1.8, 1.38, 1.15]) dot(parent, x, y, radius * size, color, .045);
}

function cherry(svg) {
  halo(svg, 145, 96, 35, '#ffadb9');
  dot(svg, 145, 96, 35, '#ffd4cd', .69);
  path(svg, 'M68 113q40-4 60-2l34-5 53 4-36 3 12 3H68 M109 121h68l-40 3Z', '#8a486c', .66);

  // Tapered boughs and fine twigs frame the clear space around the mascot.
  const bough = group(svg, {fill:'#421f3a', stroke:'#ef91aa', 'stroke-width':1, 'stroke-opacity':.6});
  node(bough, 'path', {d:`
    M-9 350Q24 306 34 250L65 224Q91 209 115 205L156 179 110 202Q78 206 57 222L37 234
    Q38 210 66 172L81 125 61 170Q29 209 24 235L-10 262Z
    M655 14Q601 90 540 107L497 150 544 115Q597 103 614 76L601 127 568 171 608 130 623 78 655 56Z`});
  line(svg, 'M29 253l43-4 41-15 58-4m-99 19 26 15 37-3m-80-76-11-34 7-41m-7 41-19-24M653 55l-74 26-61-4-38 9m74-6-38-25m28 56-23 45-30 20m111-43-32 5', '#e88ca9', 1.6, .7);

  // A small notch in each petal gives the blossoms their sakura silhouette.
  const blossom = 'M0-5Q-10-12-2-16L0-13 2-16Q10-13 5-2Q10-13 16-7L14-4 17-3Q16 3 5 2Q16 5 11 12L8 10 8 14Q0 15 0 5Q-1 16-8 14L-8 10-11 12Q-15 5-5 2Q-17 3-17-3L-14-4-16-7Q-12-13-5-2Q-9-9 0-5Z';
  const blooms = [
    [6,239,1.3],[27,218,.75],[53,218,.88],[80,210,.48],[111,201,1],[134,188,.62],[154,180,.45],
    [54,162,.96],[25,128,.67],[51,110,.51],[72,148,.78],[8,153,1.2],[32,181,.52],
    [66,252,1.2],[108,237,.62],[128,232,.94],[153,230,.49],[100,266,.81],[122,264,.52],
    [594,67,1.18],[623,47,1.15],[567,85,.82],[539,75,.62],[512,55,.52],[507,81,.94],[479,86,.56],
    [564,108,1.06],[540,114,.62],[522,131,.91],[490,149,.53],[525,151,.59],[501,169,.8],
    [613,108,1],[636,127,1.28],[597,143,.71],[570,137,.6],[572,169,1.03],[558,183,.55]
  ];
  blooms.forEach(([x,y,size], i) => {
    const flower = group(svg, {transform:'translate('+x+' '+y+') rotate('+(i*31)+') scale('+size+')'});
    path(flower, blossom, ['#de789e','#ee9fb3','#ffcccb','#ffb3cf'][i%4], .92);
    path(flower, 'M0-10 2-3 9-4 4 1 6 8 0 4-6 8-4 1-9-4-2-3Z', '#a33266', .62);
    dot(flower, 0, 0, 2.4, '#ffe2b6');
  });
  const drift = group(svg, {class:'drift blossom-breeze'});
  [[192,152],[154,263],[194,311],[75,324],[92,57],[206,66],[461,84],[549,252],[584,225],[467,211],[490,299],[601,283],[618,198]].forEach(([x,y],i) => {
    const petals = group(drift, {class:'petal'});
    const petal = path(petals,'M-8 1Q-1-8 7-3L5-1 8 0Q5 6-8 1Z','#ffc0d1',.84);
    petal.setAttribute('transform','translate('+x+' '+y+') rotate('+(i*41)+') scale('+(.45 + i%3*.23)+')');
  });
}

function trees(svg, y, slope, baseHeight, color) {
  // A single silhouette per ridge, with irregular spacing and staggered tips.
  let d = '';
  let ridge = 'M-6 362';
  for (let x = -6; x <= 654; x += Math.round(baseHeight * .36)) {
    const ground = Math.round(y + slope * Math.sin(x / 190 + .3));
    const h = Math.round(baseHeight * (.6 + .5 * Math.sin(x * 13.42) ** 2));
    ridge += 'L' + x + ' ' + Math.round(ground - baseHeight * .17);
    d += 'M' + (x-2) + ' 362';
    for (const side of [-1,1]) {
      const steps = [.96,.58,.72,.38,.48,.21,.27,0];
      if (side > 0) steps.reverse();
      steps.forEach((v, i) => {
        const w = i%2 === (side < 0 ? 0 : 1) ? .27 : .12;
        d += 'L' + Math.round(x + side * h * v * w) + ' ' + Math.round(ground - h * (1 - v));
      });
    }
    d += 'L' + (x+2) + ' 362Z';
  }
  path(svg, ridge + 'L654 362Z', color);
  path(svg, d, color);
}

function peaks(svg) {
  halo(svg, 473, 85, 36, '#c6ffe3');
  dot(svg, 473, 85, 36, '#d4ffe3', .81);
  path(svg, 'M0 193 74 152 116 171 170 130 236 190 265 169 339 209 441 104 501 164 556 126 640 181V360H0Z', '#507a79', .65);
  path(svg, 'M0 180 56 149 107 83 126 109 141 117 212 198 238 205 283 242 322 252 419 183 444 189 539 77 552 101 570 109 640 191V360H0Z', '#326262');
  path(svg, 'M0 180 56 149 107 83 92 139 66 196 0 222Z M539 77 552 101 570 109 640 191V240L579 175 551 165Z', '#1d454a');
  path(svg, 'M56 149 107 83 126 109 141 117 171 152 132 126 132 141 110 110 94 148 93 118Z M476 151 539 77 552 101 570 109 602 147 559 120 566 136 544 112 539 141 530 108 518 135 513 124Z', '#b7ebd8', .78);
  path(svg, 'M0 183 93 205 134 196 226 240 358 270 473 198 557 209 640 156V360H0Z', '#285553');
  path(svg, 'M0 208Q84 212 195 241T403 245Q532 203 640 225V270L313 300 0 255Z', '#a7e6cb', .13);
  trees(svg, 252, 37, 39, '#1a4244');
  const fog = group(svg, {class:'drift valley-mist'});
  path(fog, 'M-20 247Q50 235 167 265T398 277Q543 225 670 232L480 263 587 251Q308 337 84 268Z', '#89cebc', .26);
  path(fog, 'M4 197Q43 185 144 194L221 191 119 199Z M433 181Q507 166 601 176L507 177Z M391 303Q463 285 590 282L493 292Z', '#aeecdc', .34);
  trees(svg, 314, 54, 74, '#103437');
  trees(svg, 337, 80, 106, '#092629');
  // Three drifting clusters make a field of fireflies without animating each dot.
  for (let i=0; i<3; i++) {
    const sparks = group(svg,{class:'fireflies swarm-'+i, opacity:0});
    for (let j=0; j<5; j++) {
      const x = (j%2 ? 426 : 22) + (i*71+j*53)%175;
      const y = 156 + (i*47+j*29)%139;
      dot(sparks,x,y,9,'#a4ffc6',.08);
      dot(sparks,x,y,4,'#a4ffc6',.25);
      dot(sparks,x,y,1.8,'#f8ffac');
    }
  }
  line(svg,'M158 76q7-2 12 4 4-8 12-9m4 15q5-2 9 2 3-6 8-6m-69-27q5-1 9 3 2-6 8-7', '#b8ede1', 1.5, .76);
}

function orbit(svg) {
  for (let i=1; i<=76; i++) {
    const x = (i*227)%641, y = (i*i*73)%353;
    if (x < 210 || x > 430 || y < 70 || y > 297) dot(svg, x,y, .6 + i%4*.31,'#ebe1ff', .27 + i%5*.12);
  }
  line(svg, 'M4 124 55 68 148 105 186 45 76 18 55 68M148 105 171 177 228 154 M442 260 516 223 593 285 547 325 516 223 639 195', '#c4afff', .95, .53);
  const gleam = group(svg,{class:'drift'});
  [[4,124],[55,68],[148,105],[186,45],[76,18],[171,177],[228,154],[442,260],[516,223],[593,285],[547,325],[639,195]].forEach(([x,y],i)=>{
    dot(svg,x,y,4.7,'#c8a9ff',.2);
    dot(svg,x,y,1.7,'#eadbff');
    if(i%3 === 1) {
      const star=path(gleam,'M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12Z','#fff2c7');
      star.setAttribute('transform','translate('+x+' '+y+')');
    }
  });
  line(svg, 'M403 183Q548 210 643 37M-8 322Q97 334 210 178', '#c5a6ff', .9, .3);
  line(svg, 'M215 17l-62 32m331 157-42 23m59-36-17 9m125 28-45 24', '#daafff', 1.2, .55);

  // Each streak has a bright head, two layers of trail and a short-lived echo.
  for (const [x,y,size] of [[292,26,1],[664,142,.76]]) {
    const anchor = group(svg,{transform:'translate('+x+' '+y+') scale('+size+')'});
    const meteor = group(anchor,{class:x>640 ? 'meteor echo' : 'meteor',opacity:0});
    path(meteor,'M-2 -3 L154 -80 L3 3 Z','#c5bdff',.4);
    path(meteor,'M-1 -1.6 L114 -59 L1 1.6 Z','#ffeafc');
    dot(meteor,0,0,13,'#c7cfff',.13);
    dot(meteor,0,0,7,'#c7cfff',.4);
    dot(meteor,0,0,3,'#ffffff');
    dot(meteor,27,-10,1.8,'#dfcaff',.9);
    dot(meteor,38,-24,1.3,'#dfcaff',.8);
  }
  const rings = group(svg,{transform:'translate(533 112) rotate(-23)'});
  halo(rings,0,0,52,'#b191ff');
  node(rings,'ellipse',{rx:101,ry:20,fill:'none',stroke:'#cfa5ff','stroke-width':5,opacity:.38});
  dot(rings,0,0,53,'#54418f');
  path(rings,'M-53 0a53 53 0 0 1 106 0C18 1-15-16-53 0Z','#a285ec');
  path(rings,'M-49-20A53 53 0 0 1 38-37Q-8-45-49-20Z','#ddbbff');
  path(rings,'M-52-10Q-9-23 52-9L53-2Q-5-19-53-4Z M-51 14Q-19 8 14 14L-49 19Z','#cdb2ff',.67);
  path(rings,'M10-52A53 53 0 1 1-39 36Q49 63 10-52Z','#241e58',.48);
  line(rings,'M-102 0a102 20 0 0 0 204 0','#eec3ff',4,.94);
  line(rings,'M-111 0a111 25 0 0 0 222 0','#d3c7ff',1,.75);
  const moon=group(rings,{class:'tiny-moon'});
  dot(moon,-89,15,4,'#ffdea9');
  halo(svg,94,257,32,'#978cff');
  dot(svg,94,257,32,'#4e4386');
  path(svg,'M92 225a32 32 0 1 1-23 52Q113 288 92 225Z','#b496f4');
  path(svg,'M106 227a32 32 0 0 1 16 45Q127 244 106 227Z','#efccff');
  dot(svg,147,231,6,'#ffddb6');
}

export function scene(id) {
  const svg = node(null,'svg',{viewBox:'0 0 640 360',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
  if (id === 'rose') cherry(svg);
  if (id === 'pine') peaks(svg);
  if (id === 'astral') orbit(svg);
  return svg;
}
