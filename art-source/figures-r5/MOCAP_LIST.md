# R5.1 capture pickup

Open [Mixamo](https://www.mixamo.com/) and use an existing humanoid preview character with the same proportions across all takes. Keep the source artwork local. See [Adobe’s character and animation guide](https://helpx.adobe.com/creative-cloud/help/mixamo-rigging-animation.html).

Choose **FBX Binary**, **Without Skin**, **30 fps**, **no keyframe reduction**. Leave mirror off. Search phrases below are suggestions. Match the stated pose when the exact name is unavailable. Arm-Space is a suggested slider starting value on a 0–100 scale when available. Keep the default if the control is absent. Use In Place for locomotion if offered. Keep authored vertical motion, foot roll and the full fall.

Save one real take per row. Paths are relative to `art-source/figures-r5/`. A Mixamo-named skeleton or matching deform skeleton in a single-action GLB can use the same filename with `.glb` instead. Avoid duplicate files. For a quick first check, start with the three `attack.fbx` files and the three `idle.fbx` files. Every missing take stays pending.

## Assignment register

This is the Phase 1 capture plan for 50 existing figures and one additional camera operator. Stage 0 produces three assets. Later rows only reserve capture families. Each family shares a locomotion and reaction basis. A different grip, attack or job still needs a matching recorded take and a reviewed hand fit. Leave an incompatible take pending.

| Stage | Unit | Family | Upper body and prop check |
|---:|---|---|---|
| 0 | `infantry` | `rifle` | Low carry, fore-end support and strong-side shoulder weld at fire |
| 0 | `hatamoto_samurai` | `two_hand_blade` | Both hands stacked on the tsuka, clear the waist knot and scabbard |
| 0 | `roman_legion` | `sword_shield` | Short right thrust, left scutum stays between the opponent and the chest |
| 1 | `journalist_operator` | `civilian` | Shoulder camera, right grip, left focus ring, off-centre viewfinder |
| 1 | `journalist` | `civilian` | Right microphone near the lips, left notebook facing up |
| 1 | `visitor_scientist_modern` | `civilian` | Shoulder-width chart hold, relax the free hand for pointing |
| 1 | `rockband` | `civilian` | Guitar strap, fretting hand anchored on the neck, right strum |
| 1 | `archaeologist` | `worker` | Short brush arc with the left hand carrying the record |
| 1 | `naturalist` | `worker` | Insect net in one hand, pencil or notebook during work |
| 1 | `fieldmedic` | `worker` | Open bag at the hip, reach down for treatment |
| 1 | `ranger` | `rifle` | Maintain a clear sightline over the scope |
| 1 | `specops` | `rifle` | Keep the weapon short of the chest rig and visor |
| 1 | `rifleman` | `rifle` | Long stock, forward supporting wrist, deliberate reload |
| 2 | `builder` | `worker` | Two-handed pick, move the lead hand along the shaft during the downswing |
| 2 | `settler` | `civilian` | Walking staff ground contact, keep the pack still |
| 2 | `militaryengineer` | `worker` | One hand near the shovel grip and one on the shaft |
| 2 | `scout` | `civilian` | Short dagger carry with a free guard hand, use a dedicated captured strike |
| 2 | `slinger` | `sling` | Release from a rotating sling pouch |
| 2 | `warakaq` | `sling` | Clear the headband and the vest, release at the pouch |
| 2 | `zulu_impi` | `polearm` | Short stabbing spear with a rigid off-hand hide shield |
| 2 | `envoy` | `civilian` | Deliver the scroll without moving the satchel |
| 3 | `manatarms` | `sword_shield` | Straight sword, keep the kite shield clear of the visor |
| 3 | `praetorian_guard` | `sword_shield` | Short sword and oval shield, reserve cape clearance |
| 3 | `wuju_guard` | `sword_shield` | One-handed dao, upright rectangular shield |
| 3 | `warrior` | `sword_shield` | Round shield, short committed cut |
| 3 | `spearman` | `polearm` | Right spear thrust around a round shield |
| 3 | `swordsman` | `sword_shield` | Guard with the round shield during a one-handed cut |
| 3 | `pikeman` | `polearm` | Two hands on a long pike, plant the butt outside the feet |
| 3 | `pikeandshot` | `polearm` | Keep pike and powder bandolier separate |
| 3 | `skirmisher` | `polearm` | Javelin release, off-hand small shield |
| 3 | `persian_immortal` | `polearm` | Shield-side spear clearance, preserve quiver clearance |
| 4 | `qin_crossbow` | `bow` | Horizontal crossbow stock, latch release and reset |
| 4 | `janissary` | `rifle` | Long gun, clear loose sleeves and tall cap |
| 4 | `warriormonk` | `polearm` | Two-handed staff with sliding support hand |
| 4 | `musket` | `rifle` | Matchlock shouldered fire and muzzle loading |
| 4 | `archer` | `bow` | Bow in left hand, draw to cheek, release fingers |
| 4 | `crossbow` | `bow` | Horizontal bow limbs and stirrup, two-phase spanning |
| 5 | `missionary` | `civilian` | Support the book and plant the staff |
| 5 | `apostle` | `civilian` | Present the book without crossing the solar staff |
| 5 | `inquisitor` | `civilian` | Hold the book close and suspend the censer from its chain |
| 5 | `guru` | `civilian` | Wrist beads on the free side, walking staff |
| 5 | `great_person` | `civilian` | Carry and present a rolled document |
| 5 | `surgeon` | `worker` | Carry the case, open it before reaching inside |
| 6 | `visitor_general` | `civilian` | Raise the document and clear the cape |
| 6 | `visitor_writer` | `civilian` | Brush hand above the scroll, broad sleeve clearance |
| 6 | `visitor_artist` | `civilian` | Brush clears palette and full skirt |
| 6 | `visitor_musician` | `civilian` | Cradle the lute body, fret and pluck separately |
| 6 | `visitor_engineer` | `civilian` | Spread the plans and retain compass contact |
| 6 | `visitor_merchant` | `civilian` | Open ledger, keep coin purse low at one hip |
| 6 | `visitor_scientist` | `civilian` | Book on forearm, hold armillary sphere clear of chin |
| 6 | `visitor_scientist_renaissance` | `civilian` | Unroll the document between the wrists |

## Upper-body adaptations

- **Books and papers**. Anchor the spine or board to the supporting palm socket. Constrain the thumb to the outer edge. Release the other wrist during a recorded page turn, writing stroke or gesture. Let the pelvis and legs follow locomotion.
- **Staff and shaft**. The strong wrist owns the prop. Project the second wrist onto the grip line only during two-hand contact. Use the captured plant to hold the lower tip on terrain. A shield on the other hand stays on its own socket. Release weapons at the measured frame.
- **Guitar and lute**. Register the bridge against a chest strap or the supporting forearm, then align the fret wrist to the neck. Permit the picking hand to leave the strings between recorded strokes. Do not transfer rifle recoil.
- **Microphone**. Use a one-handed socket with a mouth-relative target during speech, keeping the mic below the lips. Independently hold the notebook, check bag clearance and lower the mic during walking.
- **Camera**. Rest the body on the outer right shoulder with the lower grip on the right socket. Let the left hand slide between the crank and lens. Align the eye to the viewfinder with a small head turn while keeping the face visible. Check fingertip depth and eye drift on both LODs. The operator remains independent of the interviewer's skeleton.
- **Bow and crossbow**. Bow takes need a moving nock and finger release. Crossbows need a stock-specific grip, trigger and spanning take. Never replay a bow draw on a crossbow. Measure the release at the projectile instead of borrowing a sword impact.
- **Non-combat roles**. The seven filenames are slots. Only select applicable recorded gestures. No civilian needs to perform a weapon strike just to fill a slot.

## Family pickup

Each row below names a recommended search phrase and an exact local file slot. Some specialist gestures may need a compatible source from another capture library. The suggested phrases and slider values are starting points, with no assumption that a catalogue supplies every motion.

## rifle

| File | Search | In Place | Arm-Space | Select a take with this motion |
|---|---|---|---:|---|
| `mocap/rifle/idle.fbx` | Rifle Idle | Off | 10 | Both hands carry a long gun at low ready |
| `mocap/rifle/move.fbx` | Rifle Walk | On | 10 | One full stride with the support hand on the fore-end |
| `mocap/rifle/turn.fbx` | Rifle Turn | On | 10 | Short pivot on a planted foot |
| `mocap/rifle/attack.fbx` | Rifle Fire | Off | 8 | Single shot from the shoulder with a short recovery |
| `mocap/rifle/work.fbx` | Rifle Reload | Off | 12 | Short standing reload |
| `mocap/rifle/hurt.fbx` | Rifle Hit Reaction | Off | 12 | Keep both feet under the hips |
| `mocap/rifle/death.fbx` | Rifle Death | Off | 15 | Complete fall with a settled final pose |

## two_hand_blade

| File | Search | In Place | Arm-Space | Select a take with this motion |
|---|---|---|---:|---|
| `mocap/two_hand_blade/idle.fbx` | Samurai Idle | Off | 10 | Both hands on one hilt with the right hand nearest the guard |
| `mocap/two_hand_blade/move.fbx` | Samurai Walk | On | 10 | One complete cycle without a cut |
| `mocap/two_hand_blade/turn.fbx` | Sword Turn | On | 12 | Turn without swapping hands |
| `mocap/two_hand_blade/attack.fbx` | Great Sword Slash | Off | 14 | A single compact diagonal cut with follow-through |
| `mocap/two_hand_blade/work.fbx` | Sword Sheath | Off | 12 | Controlled recovery, avoid a full weapon swap |
| `mocap/two_hand_blade/hurt.fbx` | Sword Hit Reaction | Off | 12 | Recover the guard after a flinch |
| `mocap/two_hand_blade/death.fbx` | Sword Death | Off | 16 | Full grounded collapse, blade clear of the neck |

## sword_shield

| File | Search | In Place | Arm-Space | Select a take with this motion |
|---|---|---|---:|---|
| `mocap/sword_shield/idle.fbx` | Sword And Shield Idle | Off | 15 | Left shield, short sword at right hip |
| `mocap/sword_shield/move.fbx` | Sword And Shield Walk | On | 14 | One full marching cycle |
| `mocap/sword_shield/turn.fbx` | Sword And Shield Turn | On | 16 | Short planted pivot |
| `mocap/sword_shield/attack.fbx` | Sword And Shield Attack | Off | 18 | Single thrust or short cut, no spin |
| `mocap/sword_shield/work.fbx` | Sword And Shield Block | Off | 15 | Brace the shield without a strike |
| `mocap/sword_shield/hurt.fbx` | Sword And Shield Hit | Off | 17 | Recover behind the shield |
| `mocap/sword_shield/death.fbx` | Sword And Shield Death | Off | 18 | Full fall, shield faces away from the body |

## polearm

| File | Search | In Place | Arm-Space | Select a take with this motion |
|---|---|---|---:|---|
| `mocap/polearm/idle.fbx` | Spear Idle | Off | 12 | Natural low guard |
| `mocap/polearm/move.fbx` | Spear Walk | On | 14 | Full stride, no dragged tip |
| `mocap/polearm/turn.fbx` | Spear Turn | On | 15 | Pivot without crossing the shins |
| `mocap/polearm/attack.fbx` | Spear Thrust | Off | 16 | Single thrust and recover |
| `mocap/polearm/work.fbx` | Staff Plant | Off | 12 | Plant the butt outside the feet |
| `mocap/polearm/hurt.fbx` | Spear Hit | Off | 15 | Short flinch and regain guard |
| `mocap/polearm/death.fbx` | Spear Death | Off | 18 | Grounded fall, spear separates safely |

## bow

| File | Search | In Place | Arm-Space | Select a take with this motion |
|---|---|---|---:|---|
| `mocap/bow/idle.fbx` | Archery Idle | Off | 12 | Relaxed string arm |
| `mocap/bow/move.fbx` | Archery Walk | On | 14 | Carry clear of the legs |
| `mocap/bow/turn.fbx` | Archery Turn | On | 14 | Pivot in guard |
| `mocap/bow/attack.fbx` | Standing Aim Shoot | Off | 16 | Draw, aim, release and settle |
| `mocap/bow/work.fbx` | Nock Arrow | Off | 16 | Quiver to nock |
| `mocap/bow/hurt.fbx` | Archer Hit | Off | 15 | Recoil without releasing |
| `mocap/bow/death.fbx` | Archer Death | Off | 18 | Finish with both shoulders at rest |

## sling

| File | Search | In Place | Arm-Space | Select a take with this motion |
|---|---|---|---:|---|
| `mocap/sling/idle.fbx` | Throw Idle | Off | 12 | Hand outside the hip |
| `mocap/sling/move.fbx` | Walk Carry | On | 12 | Full cycle with clear pouch |
| `mocap/sling/turn.fbx` | Standing Turn | On | 12 | Pivot keeping the hands clear |
| `mocap/sling/attack.fbx` | Overhand Throw | Off | 17 | Use a real sling release take with visible pouch path |
| `mocap/sling/work.fbx` | Load Sling | Off | 13 | Both hands at the pouch |
| `mocap/sling/hurt.fbx` | Standing Hit | Off | 14 | Short upper-body recoil |
| `mocap/sling/death.fbx` | Falling Back Death | Off | 17 | Complete fall to rest |

## worker

| File | Search | In Place | Arm-Space | Select a take with this motion |
|---|---|---|---:|---|
| `mocap/worker/idle.fbx` | Tool Idle | Off | 13 | Weight settled under the tool |
| `mocap/worker/move.fbx` | Carry Walk | On | 15 | Full stride without shaft clipping |
| `mocap/worker/turn.fbx` | Turn With Tool | On | 14 | Feet pivot under load |
| `mocap/worker/attack.fbx` | Pickaxe Strike | Off | 16 | A single contact with recovery |
| `mocap/worker/work.fbx` | Digging | Off | 18 | A controlled dig and lift |
| `mocap/worker/hurt.fbx` | Hit Reaction | Off | 14 | Hands stay on the held object where appropriate |
| `mocap/worker/death.fbx` | Death From Front | Off | 16 | Complete fall to the ground |

## civilian

| File | Search | In Place | Arm-Space | Select a take with this motion |
|---|---|---|---:|---|
| `mocap/civilian/idle.fbx` | Standing Idle | Off | 8 | Relaxed shoulders and quiet hands |
| `mocap/civilian/move.fbx` | Walking | On | 10 | One complete neutral stride |
| `mocap/civilian/turn.fbx` | Standing Turn | On | 10 | Short step and pivot |
| `mocap/civilian/attack.fbx` | Defensive Gesture | Off | 12 | Role-appropriate gesture only |
| `mocap/civilian/work.fbx` | Talking Gesture | Off | 11 | Select a recorded occupation-specific upper body |
| `mocap/civilian/hurt.fbx` | Hit Reaction | Off | 13 | Flinch, recover and stabilise prop |
| `mocap/civilian/death.fbx` | Standing Death | Off | 16 | Full fall and settled last pose |

## Review after import

Use the Blender build and the isolated R5 checks in [README.md](README.md). Verify local bone continuity, weapon and support-hand alignment, heel to toe contact, timing at the actual muzzle or blade tip, and a complete settled fall. Review eight evenly spaced attack frames with the detected event shown separately. Keep source motion out of public packages. A passing static build cannot establish any of these motion results.
