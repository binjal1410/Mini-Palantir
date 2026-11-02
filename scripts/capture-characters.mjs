// Headless QA using the same Rive engine, without a browser or a signed-in account.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.dirname(web), project = path.join(web,"rive/finance-character");
const qa = path.join(web,"rive/character-qa");
fs.mkdirSync(qa,{recursive:true});
fs.writeFileSync(path.join(qa,"rive.yaml"),"name: character-qa\nmain: doodle-curly\n");
const source=fs.readFileSync(path.join(project,"scene.rml"),"utf8").replaceAll('file="assets/','file="../finance-character/assets/');
const cli=process.env.RIVE_CLI || path.join(root,".tools/rive/rive.exe");
for(const [mood,name] of ["idle","happy","panic","sleepy","detective","warning","sync"].entries()){
  const scene=source.replaceAll('name="mood" id=',`name="mood" value="${mood}" id=`).replaceAll('name="isSleepy" id=',`name="isSleepy" value="${mood===3}" id=`);
  fs.writeFileSync(path.join(qa,"scene.rml"),scene);
  execFileSync(cli,[qa,`--screenshot=${path.join(qa,`${name}.png`)}`,"--artboard=doodle-curly","--advance=600ms"],{stdio:"inherit",windowsHide:true});
}
console.log(`Captured 7 state-machine poses in ${qa}`);
