#!/usr/bin/env bash
# Converts raw Codex PNGs into runtime WebPs and refreshes manifest.json (prompt + sha256 per image).
cd "$(dirname "$0")"
OUT=../../web/assets
for n in industrial modern atomic information future; do
  ffmpeg -loglevel error -y -i raw/menu-photo-$n.png -vf "scale=1600:-2:flags=lanczos" -c:v libwebp -quality 74 "$OUT/ui/annals/menu-photo-$n.webp"
done
for n in agrarian engineer merchant warlord educator curator theologian diplomat; do
  ffmpeg -loglevel error -y -i raw/gov-$n.png -vf "scale=640:960:flags=lanczos" -c:v libwebp -quality 80 "$OUT/governors/gov_$n-v2.webp"
done
node -e '
const fs=require("fs"),c=require("crypto"),out=[];
for(const f of fs.readdirSync("prompts").filter(f=>f.endsWith(".txt")).sort()){const n=f.slice(0,-4),raw="raw/"+n+".png";if(!fs.existsSync(raw))continue;
 const runtime=n.startsWith("gov-")?"web/assets/governors/gov_"+n.slice(4)+"-v2.webp":"web/assets/ui/annals/"+n+".webp";
 out.push({key:n,generator:"Codex CLI built-in image tool (2026-12-06)",prompt:fs.readFileSync("prompts/"+f,"utf8").trim(),source:"art-source/ui-revamp-20261206/"+raw,sha256:c.createHash("sha256").update(fs.readFileSync(raw)).digest("hex"),runtime});}
fs.writeFileSync("manifest.json",JSON.stringify(out,null,1));console.log(out.length+" entries");'
