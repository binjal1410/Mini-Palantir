// Original artwork is embedded unchanged. Rive mesh weights articulate the art;
// native vector props and timelines provide the financial reactions.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.dirname(web);
const project = path.join(web, "rive/finance-character");
const output = path.join(web, "public");
fs.mkdirSync(project, { recursive: true });
fs.mkdirSync(path.join(project, "assets"), { recursive: true });
fs.mkdirSync(path.join(output, "character-previews"), { recursive: true });
const choices = [
  ["doodle-wave", "Si Penyapa", "20", "doodle"],
  ["doodle-curly", "Si Ceria", "21", "doodle"],
  ["doodle-active", "Si Aktif", "211", "doodle"],
  ["doodle-glasses", "Si Teliti", "23", "doodle"],
  ["doodle-calm", "Si Santai", "25", "doodle"],
  ["doodle-runner", "Si Pelari", "27", "doodle"],
  ["doodle-creative", "Si Kreatif", "29", "doodle"],
  ["editorial-thoughtful", "Si Pemikir", "5", "editorial"],
  ["editorial-sunshine", "Si Optimis", "9", "editorial"],
  ["editorial-bold", "Si Berani", "4", "editorial"],
];
const esc = value => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;");
let seq = 0;
const id = () => `0:${++seq}`;
const color = value => `<SolidColor colorValue="${value}"/>`;
const fill = value => `<Fill>${color(value)}</Fill>`;
const stroke = (value = "FF27352D", thickness = 2.5) => `<Stroke thickness="${thickness}" cap="round" join="round">${color(value)}</Stroke>`;
const shape = (geometry, paint, attrs = "") => `<Shape ${attrs}>${geometry}${paint}</Shape>`;
const ellipse = (x,y,w,h,paint) => shape(`<Ellipse width="${w}" height="${h}" originX="0.5" originY="0.5"/>`,paint,`x="${x}" y="${y}"`);
const rectangle = (x,y,w,h,paint) => shape(`<Rectangle width="${w}" height="${h}" originX="0.5" originY="0.5" cornerRadiusTL="4" cornerRadiusTR="4" cornerRadiusBL="4" cornerRadiusBR="4"/>`,paint,`x="${x}" y="${y}"`);
const line = (points,paint=stroke(),closed=false) => shape(`<PointsPath isClosed="${closed}">${points.map(([x,y])=>`<StraightVertex x="${x}" y="${y}"/>`).join("")}</PointsPath>`,paint);
function keys(object, property, frames) {
  return `<KeyedObject objectId="${object}"><KeyedProperty propertyKey="${property}">${frames.map(([frame,value])=>`<KeyFrameDouble frame="${frame}" value="${value}" interpolationType="cubic"><CubicEaseInterpolator x1="0.42" y1="0" x2="0.58" y2="1"/></KeyFrameDouble>`).join("")}</KeyedProperty></KeyedObject>`;
}
function varint(n) { const a=[]; do { let v=n&127; n>>>=7; if(n)v|=128; a.push(v); } while(n); return a; }
const manifest = [];
const artboards = [];
const assets = [];
for (const [name,label,source,collection] of choices) {
  const original = path.join(root, "Character", `Aset Character ${source}.png`);
  const localAsset = path.join(project, "assets", `${name}.png`);
  const file = fs.existsSync(original) ? original : localAsset;
  const png = fs.readFileSync(file);
  if (file !== localAsset) fs.copyFileSync(file, localAsset);
  const w=png.readUInt32BE(16), h=png.readUInt32BE(20);
  const asset=id(), artboard=id(), machine=id(), mood=id(), sleepy=id();
  const big=id(), happy=id(), warn=id();
  const body=id(), head=id(), armL=id(), armR=id(), legL=id(), legR=id();
  const assembly=id(), mask=id(), propSolo=id(), idleProp=id();
  const props={ happy:id(), panic:id(), sleepy:id(), detective:id(), warning:id(), sync:id() };
  const animations=Array.from({length:7},id), states=Array.from({length:7},id);
  const scale=Math.min(186/w,208/h);
  const bones=[
    [body,0,h*.08], [head,0,-h*.26], [armL,-w*.24,-h*.04],
    [armR,w*.24,-h*.04], [legL,-w*.15,h*.27], [legR,w*.15,h*.27],
  ];
  // Boundary contour first, then interior grid points, as required by Rive.
  const grid=8, coords=[];
  for(let y=0;y<=grid;y++)for(let x=0;x<=grid;x++)if(x===0||y===0||x===grid||y===grid)coords.push([x,y]);
  const contourCount=coords.length;
  for(let y=1;y<grid;y++)for(let x=1;x<grid;x++)coords.push([x,y]);
  const index=new Map(coords.map(([x,y],i)=>[`${x},${y}`,i]));
  const triangles=[];
  for(let y=0;y<grid;y++)for(let x=0;x<grid;x++){
    const a=index.get(`${x},${y}`),b=index.get(`${x+1},${y}`),c=index.get(`${x+1},${y+1}`),d=index.get(`${x},${y+1}`);
    triangles.push(a,b,c,a,c,d);
  }
  const vertices=coords.map(([gx,gy],i)=>{
    const u=gx/grid,v=gy/grid;
    let bone=0, weight=0;
    if(v<.36){bone=1;weight=Math.round(Math.min(1,(.43-v)/.25)*220);}
    else if(v>.68){bone=u<.5?4:5;weight=Math.round(Math.min(1,(v-.6)/.25)*200);}
    else if(u<.3){bone=2;weight=Math.round((.3-u)/.3*190);}
    else if(u>.7){bone=3;weight=Math.round((u-.7)/.3*190);}
    const values=weight ? ((255-weight)|(weight<<8)) : 255;
    const indices=weight ? (1|((bone+1)<<8)) : 1;
    const type=i<contourCount?"ContourMeshVertex":"MeshVertex";
    return `<${type} x="${(u-.5)*w}" y="${(v-.5)*h}" u="${u}" v="${v}"><Weight values="${values}" indices="${indices}"/></${type}>`;
  }).join("");
  const mesh=`<Image assetId="${asset}" name="Original character skin"><Mesh name="Articulated 2D mesh" triangleIndexBytes="${Buffer.from(triangles.flatMap(varint)).toString("base64")}">${vertices}<Skin tx="0" ty="0">${bones.map(([bone,x,y])=>`<Tendon boneId="${bone}" tx="${x}" ty="${y}"/>`).join("")}</Skin></Mesh><ClippingShape sourceId="${mask}"/></Image>`;
  const boneNodes=bones.map(([bone,x,y],i)=>`<RootBone id="${bone}" x="${x}" y="${y}" length="${h*.15}" name="${["Torso","Head","Left arm","Right arm","Left leg","Right leg"][i]}"/>`).join("");
  const propArt=[
    `<Node id="${props.happy}" name="Celebration" opacity="0">${line([[243,74],[243,88]],stroke("FFBC8A2A",2))}${ellipse(243,81,25,25,fill("FFFFD66D")+stroke("FFBC8A2A",1.5))}${line([[69,60],[73,67],[81,69],[74,73],[72,81],[68,74],[60,70],[68,67]],fill("FFE5B3EF"),true)}${ellipse(215,46,5,5,fill("FF7BC394"))}</Node>`,
    `<Node id="${props.panic}" name="Large transaction alert" opacity="0">${rectangle(253,72,8,25,fill("FFDD825D"))}${ellipse(253,95,8,8,fill("FFDD825D"))}${line([[246,44],[254,35],[262,44]],stroke("FFDD825D"))}</Node>`,
    `<Node id="${props.sleepy}" name="Sleep" opacity="0">${line([[235,55],[251,55],[235,70],[251,70]],stroke("FF7085A8",3))}${line([[260,32],[270,32],[260,42],[270,42]],stroke("FF7085A8",2))}</Node>`,
    `<Node id="${props.detective}" name="Magnifying glass" opacity="0">${ellipse(235,154,44,44,fill("44C8E3E8")+stroke("FF3E5968",4))}${line([[249,171],[267,194]],stroke("FF3E5968",8))}${line([[222,147],[225,142],[232,140]],stroke("BBFFFFFF",3))}</Node>`,
    `<Node id="${props.warning}" name="Budget sign" opacity="0">${rectangle(238,149,4,16,fill("FF8D6037"))}${ellipse(238,163,4,4,fill("FF8D6037"))}${rectangle(238,154,63,47,fill("FFFFDF8E")+stroke("FF9A7958",2))}${line([[238,173],[238,240]],stroke("FF9A7958",5))}</Node>`,
    `<Node id="${props.sync}" name="Gmail delivery" opacity="0">${line([[211,95],[235,112],[259,95]],stroke("FF7FA38A",2))}${rectangle(235,110,51,35,fill("FFFFFFFF")+stroke("FF7FA38A",2))}${line([[200,114],[190,114]],stroke("FF7FA38A",2))}${line([[201,123],[184,123]],stroke("FF7FA38A",2))}</Node>`,
  ].join("").replaceAll(' opacity="0"', '');
  const reactionProps=`<Solo name="Active reaction prop" id="${propSolo}" activeComponentId="${idleProp}"><Node id="${idleProp}" name="No prop"/>${propArt}</Solo>`;
  const stateMachine=`<StateMachine name="State Machine 1" id="${machine}"><StateMachineNumber name="mood" id="${mood}"/><StateMachineBool name="isSleepy" id="${sleepy}"/><StateMachineTrigger name="triggerBig" id="${big}"/><StateMachineTrigger name="triggerHappy" id="${happy}"/><StateMachineTrigger name="triggerWarn" id="${warn}"/><StateMachineLayer name="Financial reactions"><AnyState x="0" y="-180">${[[big,2],[happy,1],[warn,5]].map(([trigger,i])=>`<StateTransition stateToId="${states[i]}" duration="180"><TransitionTriggerCondition inputId="${trigger}"/></StateTransition>`).join("")}${states.map((state,i)=>`<StateTransition stateToId="${state}" duration="220"><TransitionNumberCondition inputId="${mood}" opValue="equal" value="${i}"/>${i===3?`<TransitionBoolCondition inputId="${sleepy}" opValue="equal"/>`:""}</StateTransition>`).join("")}</AnyState><ExitState x="180" y="-180"/><EntryState x="-180" y="0"><StateTransition stateToId="${states[0]}"/></EntryState>${states.map((state,i)=>`<AnimationState id="${state}" x="${(i%4)*220}" y="${Math.floor(i/4)*170}" reset="true" animationId="${animations[i]}"/>`).join("")}</StateMachineLayer></StateMachine>`;
  const timelines=animations.map((animation,i)=>{
    const duration=i===0?240:i===3?240:120;
    const frame=(values)=>values.map((v,j)=>[Math.round(j*duration/(values.length-1)),v]);
    let content=`<KeyedObject objectId="${propSolo}"><KeyedProperty propertyKey="296"><KeyFrameId value="${i===0?idleProp:props[["idle","happy","panic","sleepy","detective","warning","sync"][i]]}" frame="0"/></KeyedProperty></KeyedObject>`;
    content+=keys(assembly,14,frame(i===1?[154,143,154,146,154]:[154,153,154]));
    content+=keys(head,15,frame(i===3?[0,.07,.09]:i===4?[0,-.045,.035,0]:[0,.008,0]));
    content+=keys(armL,15,frame(i===1?[0,.18,0,.14,0]:i===2?[0,.12,.06,0]:[0,.01,0]));
    content+=keys(armR,15,frame(i===6?[0,-.2,.06,-.18,0]:i===5?[0,-.12,-.12]:i===4?[0,-.1,-.05]:i===1?[0,-.18,0,-.14,0]:[0,-.01,0]));
    content+=keys(legL,15,frame(i===6?[0,.07,-.07,.07,0]:[0,0,0]));
    content+=keys(legR,15,frame(i===6?[0,-.07,.07,-.07,0]:[0,0,0]));
    if(i===6)content+=keys(props.sync,14,frame([0,-10,0]));
    if(i===1)content+=keys(props.happy,14,frame([5,-5,5]));
    if(i===4)content+=keys(props.detective,13,frame([0,-7,0]));
    return `<LinearAnimation id="${animation}" name="${["idle","happy","panic","sleepy","detective","warning","sync"][i]}" duration="${duration}" loopValue="${i===0||i===3||i===6?"loop":"oneShot"}">${content}</LinearAnimation>`;
  }).join("");
  artboards.push(`<Artboard name="${name}" width="320" height="300" id="${artboard}" defaultStateMachineId="${machine}">${reactionProps}<Node id="${assembly}" name="Character rig" x="160" y="154" scaleX="${scale}" scaleY="${scale}">${mesh}${boneNodes}<Shape id="${mask}" name="Remove source frame"><Rectangle width="${w-10}" height="${h-10}" originX="0.5" originY="0.5"/></Shape></Node>${ellipse(160,266,142,8,fill("22759A71"))}${stateMachine}${timelines}</Artboard>`);
  assets.push(`<ImageAsset id="${asset}" name="${name}" file="${esc(path.relative(project,localAsset).replaceAll("\\","/"))}"/>`);
  fs.copyFileSync(file,path.join(output,"character-previews",`${name}.png`));
  manifest.push({id:name,name:label,collection,source:`Character/Aset Character ${source}.png`,preview:`/character-previews/${name}.png`});
}
fs.writeFileSync(path.join(project,"rive.yaml"),"name: finance-character\nmain: doodle-curly\n");
fs.writeFileSync(path.join(project,"scene.rml"),`<Rive version="1" kind="fragment">${artboards.join("\n")}${assets.join("\n")}</Rive>`);
fs.writeFileSync(path.join(web,"src/lib/character-catalog.json"),JSON.stringify(manifest,null,2)+"\n");
const cli=process.env.RIVE_CLI || path.join(root,".tools/rive",process.platform==="win32"?"rive.exe":"rive");
execFileSync(cli,[project,"--once","--format=json"],{stdio:"inherit",windowsHide:true});
fs.copyFileSync(path.join(project,"build/finance-character.riv"),path.join(output,"finance-character.riv"));
fs.copyFileSync(path.join(web,"node_modules/@rive-app/canvas/rive.wasm"),path.join(output,"rive.wasm"));
console.log(`Built ${manifest.length} articulated 2D characters (7 doodle, 3 editorial).`);
