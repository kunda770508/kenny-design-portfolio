// Build the catalogue once. Every vertex has the same identity in the sphere,
// the three sculptures and the reflection, even when the draw range changes.
const TAU = 2 * Math.PI;

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function sampleWeb(random) {
  const pick = random();
  const layer = pick < .52 ? 0 : pick < .80 ? 1 : 2;
  const width = 1.13 - layer * .045;
  const height = .72 - layer * .025;
  const kind = random();
  let x, y, dx = 1, dy = 0, ink = .42;

  function line(x1, y1, x2, y2, thickness = .009) {
    const t = random();
    dx = x2 - x1;
    dy = y2 - y1;
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    const trace = (random() - .5) * thickness;
    x = x1 + dx * length * t - dy * trace;
    y = y1 + dy * length * t + dx * trace;
  }
  function frame(left, bottom, right, top, thickness) {
    const w = right - left, h = top - bottom;
    const d = random() * 2 * (w + h);
    if (d < w) line(left, top, right, top, thickness);
    else if (d < w + h) line(right, top, right, bottom, thickness);
    else if (d < 2 * w + h) line(right, bottom, left, bottom, thickness);
    else line(left, bottom, left, top, thickness);
  }

  let lift = 0;
  if (kind < .28) {
    frame(-width, -height, width, height, .024);
    ink = 1;
  } else if (kind < .42) {
    if (random() < .72) line(-width, height - .18, width, height - .18);
    else {
      const angle = random() * TAU;
      x = -width + .10 + Math.floor(random() * 3) * .11 + .024 * Math.cos(angle);
      y = height - .09 + .024 * Math.sin(angle);
    }
    ink = .85;
  } else if (layer === 0 && kind < .64) {
    const stroke = Math.floor(random() * 5);
    const code = [
      [-.34,.23,-.54,.025], [-.54,.025,-.34,-.16], [.04,.31,-.17,-.23],
      [.23,.23,.43,.025], [.43,.025,.23,-.16]
    ][stroke];
    line(...code, .046);
    lift = .17;
    ink = 1.1;
  } else if (kind < .80) {
    const row = Math.floor(random() * 6);
    const start = layer === 0 ? .60 : .15;
    const length = (layer === 0 ? .33 : .62) * (1 - (row % 3) * .18);
    line(start, .32 - row * .135, start + length, .32 - row * .135, .013);
    ink = .72;
  } else if (kind < .88) {
    frame(-width + .12, -height + .13, -width + .27, height - .30, .014);
    ink = .68;
  } else {
    x = (random() * 2 - 1) * width;
    y = (random() * 2 - 1) * height;
    ink = .20;
  }
  // Rotate the common stack in world space. Each sheet also has its own
  // translation and bevel thickness, so its rear edge reads through the glass.
  x += (layer - 1) * .19;
  y += (layer - 1) * .20;
  const z = .48 - layer * .48 + lift + (random() - .5) * .035;
  return {
    point: [x * .93 - z * .37, y + x * .07 + z * .11, x * .37 + z * .93, ink*(1-.15*layer)],
    tangent: [dx * .93, dy + dx * .07, dx * .37]
  };
}

function makeTree(random) {
  const limbs = [], buds = [];
  function branch(start, end, control, radius, level) {
    const limb = { start, end, control, radius, level };
    limbs.push(limb);
    if (level === 5) buds.push(end);
    return limb;
  }
  function onLimb(limb, t) {
    const u = 1-t;
    return limb.start.map((v,k) => v*u*u + 2*u*t*limb.control[k] + t*t*limb.end[k]);
  }
  function fork(start, angle, reach, rise, radius, level) {
    const end = [start[0]+reach*Math.cos(angle), start[1]+rise, start[2]+reach*Math.sin(angle)];
    const control = [start[0]+reach*.31*Math.cos(angle-.28), start[1]+rise*.86,
      start[2]+reach*.31*Math.sin(angle-.28)];
    const limb = branch(start,end,control,radius,level);
    if (level >= 5) return;
    for (const sign of [-1,1]) {
      fork(onLimb(limb,.70+.30*random()), angle+sign*(.48+.70*random()),
        reach*(.60+.17*random()), rise*(.52+.24*random()), radius*.58, level+1);
    }
  }
  const trunk = branch([-.07,-1.10,.04],[.02,.08,0],[-.20,-.48,.10],.18,0);
  for(let i=0;i<20;i++) {
    const h=i/19;
    fork(onLimb(trunk,.32+.66*h), i*2.39996+.16*random(),
      .62-.31*h+.10*random(), .44+.13*h+.09*random(), .069-.022*h, 1);
  }
  const tiers = Array.from({length:6},(_,level)=>limbs.filter(limb=>limb.level===level));
  // Overlapping leaf clusters give the crown an irregular dome; its underside
  // stays open so the trunk and the first forks read through the foliage.
  const compress = ([x,y,z]) => [x, y > 0 ? y*.71 : y, z];
  const foliage = buds.map(compress);
  for (let i=0; i<500; i++) {
    const a=random()*TAU, r=Math.sqrt(random());
    const rim=1+.055*Math.sin(7*a)+.040*Math.cos(11*a);
    const elevation=.30+.71*Math.sqrt(1-r*r)+.15*random()+.085*Math.sin(4*a+6*r);
    foliage.push([1.37*r*rim*Math.cos(a),elevation,1.13*r*rim*Math.sin(a)]);
  }
  return signal => {
    if (signal) {
      const level=Math.floor(random()*5), tier=tiers[level];
      const limb=tier[Math.floor(random()*tier.length)];
      return {point:[...compress(limb.start),1], tangent:compress(limb.control), end:compress(limb.end)};
    }
    if(random()<.62) {
      const bud=foliage[Math.floor(random()*foliage.length)];
      const angle=random()*TAU, polar=2*random()-1, xy=Math.sqrt(1-polar*polar);
      const r=Math.cbrt(random());
      return {point:[bud[0]+.15*r*xy*Math.cos(angle),bud[1]+.10*r*polar,
        bud[2]+.13*r*xy*Math.sin(angle),.58+.4*random()], tangent:[.2,.2,.06]};
    }
    const pick=random(), level=pick<.19?0:1+Math.floor((pick-.19)/.81*5);
    const tier=tiers[level], limb=tier[Math.floor(random()*tier.length)];
    const t=random(), center=onLimb(limb,t);
    const tangent=limb.end.map((v,k)=>2*((1-t)*(limb.control[k]-limb.start[k])+t*(v-limb.control[k])));
    const length=Math.hypot(...tangent);
    const [tx,ty,tz]=tangent.map(v=>v/length);
    const horizontal=Math.hypot(tx,ty) || 1;
    const ax=ty/horizontal, ay=-tx/horizontal;
    const angle=random()*TAU;
    const ridges=.85+.15*Math.sin(7*angle+t*3);
    const rootFlare=level===0 ? 1+.93*(1-t)**5 : 1;
    const r=limb.radius*(1-.48*t)*ridges*rootFlare*Math.pow(random(),.32);
    const a=r*Math.cos(angle), b=r*Math.sin(angle);
    const point=compress([center[0]+ax*a-tz*ay*b,center[1]+ay*a+tz*ax*b,center[2]+(tx*ay-ty*ax)*b]);
    return {point:[...point,.72+.28*Math.sin(angle)**2], tangent:[tx,ty,tz]};
  };
}

export function makeParticleAttributes(count) {
  const random = seededRandom(37011);
  const treeSample = makeTree(random);
  const arrays = {};
  for (const [name, size] of Object.entries({position:3, aWeb:4, aWebFlow:3,
    aRibbon:3, aTree:4, aTreeFlow:3, aTreeEnd:3, aSeed:4})) {
    arrays[name] = { array:new Float32Array(count*size), size };
  }
  for (let i=0;i<count;i++) {
    const u=random(), v=random(), az=u*TAU, y=2*v-1, xy=Math.sqrt(1-y*y);
    const radius=(random()<.83?.92:Math.cbrt(random()))*.96;
    arrays.position.array.set([radius*xy*Math.cos(az),radius*y,radius*xy*Math.sin(az)],i*3);
    const seed=[random(),random(),random(),random()];
    const web=sampleWeb(random), tree=treeSample(seed[3]>=.984);
    arrays.aWeb.array.set(web.point,i*4);
    arrays.aWebFlow.array.set(web.tangent,i*3);
    arrays.aTree.array.set(tree.point,i*4);
    arrays.aTreeFlow.array.set(tree.tangent,i*3);
    if (tree.end) arrays.aTreeEnd.array.set(tree.end,i*3);

    const angle=random()*TAU;
    const across=random()<.18 ? (random()<.5?-1:1) : Math.round((2*random()-1)*20)/20;
    const skin=(random()<.5?-1:1)*(.025+.013*(1-across*across));
    arrays.aRibbon.array.set([angle,across*.265,skin],i*3);
    arrays.aSeed.array.set(seed,i*4);
  }
  return arrays;
}
