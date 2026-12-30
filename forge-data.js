/* FORGE data: the programme, session notes, food plan, terms and body drawing. The only place to edit them.
   sets: how many. reps: 'low-high' plus a unit if it is not plain reps. rest: seconds. Muscles are listed main one first. */
(function () {
'use strict';

/* lifts taken out of the plan in December 2026: old logs still open and count, and they are offered as swaps */
const RETIRED = [
    { name: "Barbell Shrugs (heavy)", equip: "Barbell · Standing", sets: 3, reps: "8-10", tempo: "2-0-1-2", rest: 60,
      muscles: "Upper traps — YOKE BUILDER",
      cue: "<strong>Shrug STRAIGHT UP — not back, not rolling. Squeeze traps 2s at top.</strong> Go heavy. Barbell lets you load more than DBs." },
    { name: "Reverse EZ Bar Curl", equip: "EZ Curl Bar · Overhand (Pronated) Grip", sets: 2, reps: "10-12", tempo: "2-0-1-1", rest: 60,
      muscles: "Brachioradialis · forearm extensors · outer arm — FOREARM SIZE",
      cue: "<strong>Overhand (palms DOWN) grip. Curl up with zero wrist bend.</strong> This is THE forearm builder. Hits the brachioradialis — the muscle on the outer arm that makes forearms look thick. Keep elbows pinned to sides. <span class=\"ttag\" style=\"background:rgba(177,135,255,0.15);color:#b187ff;border-color:rgba(177,135,255,0.3);\">V-TAPER</span>" },
];
const PROGRAM = {
  'upper-a': { dur: "80 MIN", ex: [
    { name: "Barbell Flat Bench Press", equip: "Barbell · Power Rack · STRENGTH", sets: 4, reps: "4-6", tempo: "3-1-1-0", rest: 180,
      muscles: "RIR 1-2 · Mid chest · anterior delt · triceps",
      cue: "<strong>Arch back, retract scapulae, feet flat. Bar touches lower sternum.</strong> 3s eccentric, 1s pause at chest. Add 2.5kg when you hit 6 on ALL 4 sets." },
    { name: "Seated Cable Row", equip: "Cable Row Machine · V-Bar", sets: 3, reps: "10-12", tempo: "2-1-1-0", rest: 90,
      muscles: "Lats · rhomboids · mid traps",
      cue: "<strong>Close-grip V-bar, pull to lower chest, squeeze scapulae 1s.</strong> Slight lean back ok but no momentum. <em style=\"color:var(--muted)\">Alt: Chest-Supported DB Row</em>" },
    { name: "Machine Shoulder Press", equip: "Shoulder Press Machine · Seated", sets: 3, reps: "8-10", tempo: "2-0-1-1", rest: 120,
      muscles: "Anterior delt · lateral delt · triceps",
      cue: "<strong>Machine gives constant tension through FULL ROM — far superior to free weights for delt growth (9.7/10).</strong> Controlled 2s negative. Don't lock out — keep tension on delts. <em style=\"color:var(--muted)\">Alt: Seated DB OHP</em>" },
    { name: "Pec Deck Fly", equip: "Pec Deck Machine · Seated", sets: 3, reps: "10-12", tempo: "2-0-1-2", rest: 60,
      muscles: "Pec Major (constant tension) · inner chest squeeze",
      cue: "<strong>Seat height so the handles sit level with your mid chest.</strong> Shoulder blades stay on the pad. Bring the handles together and squeeze 2s, then open until you feel a stretch, no further. <em style=\"color:var(--muted)\">Alt: Cable Fly (mid-height)</em>" },
    { name: "Cable Lateral Raise (cross-body)", equip: "Cable · D-Handle · Low Pulley", sets: 3, reps: "12-15 each", tempo: "2-0-1-2", rest: 60,
      muscles: "Lateral delt (medial head) — CAPPED SHOULDERS",
      cue: "<strong>Cable crosses BEHIND body — constant tension on lateral delt, far superior to DBs.</strong> Lead with elbow, pinky tilted slightly up, hold peak 2s. Drop set on final set. 3 sets here + 3 on Thu = 6 sets/week. <span class=\"ttag tt-ds\">DROP SET final</span>" },
    { name: "Cable Face Pull (rope, high)", equip: "Cable · Rope · High Pulley", sets: 3, reps: "15-20", tempo: "2-0-1-2", rest: 60,
      muscles: "Rear delts · external rotators · mid traps",
      cue: "<strong>Pull to forehead. At end range, externally rotate — thumbs point backward.</strong> This + Reverse Pec Deck on Thu = 6 sets rear delts/week for 3D shoulders." },
    { name: "Dips (upright torso, tricep focus)", equip: "Dip Bars · Bodyweight or Weighted", sets: 2, reps: "8-12", tempo: "3-0-1-1", rest: 90,
      muscles: "Triceps all heads · lower chest · anterior delt",
      cue: "<strong>Keep torso UPRIGHT for tricep focus (leaning forward = more chest).</strong> Full lockout at top, 3s eccentric. Cables are king for isolation (pushdown + overhead ext), but dips are the best compound for tricep overload. <em style=\"color:var(--muted)\">Alt: Close-Grip Bench Press</em>" },
    { name: "Overhead Cable Tricep Extension (rope)", equip: "Cable · Rope · Low Pulley", sets: 3, reps: "10-12", tempo: "3-0-1-1", rest: 60,
      muscles: "Triceps LONG HEAD (stretch position)",
      cue: "<strong>Face AWAY from stack. Let rope go deep behind head for full long-head stretch.</strong> Elbows forward, don't flare. Long head = biggest tricep head. <em style=\"color:var(--muted)\">Alt: Overhead DB Extension</em>" },
    { name: "Cable Pushdown (V-bar)", equip: "Cable · V-Bar · High Pulley", sets: 2, reps: "12-15", tempo: "2-0-1-2", rest: 45,
      muscles: "Triceps LATERAL HEAD (outer sweep) — HORSESHOE",
      cue: "<strong>Elbows pinned to sides. Push down until FULL lockout, squeeze 2s.</strong> Lateral head = the outer tricep sweep that shows in a T-shirt. Long head (overhead) + lateral head (pushdown) = complete 3D triceps. <em style=\"color:var(--muted)\">Alt: Single-Arm Cable Pushdown (9.5/10)</em> <span class=\"ttag tt-ds\">DROP SET final</span>" },
    { name: "Plate Neck Extension (face down)", equip: "Flat Bench · Weight Plate · Towel", sets: 2, reps: "15-20", tempo: "2-0-1-1", rest: 45,
      muscles: "Neck extensors · upper traps · splenius capitis",
      cue: "<strong>Lie face DOWN, head off edge. Plate on back of head. Lift the head back until it is level with your body, lower slowly.</strong> Start LIGHT (2.5-5 kg). A thick neck at 6'1\" completely changes how your physique reads. <span class=\"ttag\" style=\"background:rgba(255,45,120,0.15);color:#ff2d78;border-color:rgba(255,45,120,0.3);\">NECK</span>" },
    { name: "Plate Neck Curl (face up)", equip: "Flat Bench · Weight Plate · Towel", sets: 2, reps: "15-20", tempo: "2-0-1-1", rest: 45,
      muscles: "Neck flexors · SCM · deep cervical flexors",
      cue: "<strong>Lie face UP, head off edge. Plate on forehead. Tuck the chin and curl it toward your chest, lower slowly.</strong> Balances the neck extension. Ties into upper traps for the yoke. <span class=\"ttag\" style=\"background:rgba(255,45,120,0.15);color:#ff2d78;border-color:rgba(255,45,120,0.3);\">NECK</span>" }
  ] },
  'lower-a': { dur: "80 MIN", ex: [
    { name: "Barbell Back Squat (high bar)", equip: "Barbell · Squat Rack · STRENGTH", sets: 4, reps: "4-6", tempo: "3-1-1-0", rest: 180,
      muscles: "RIR 1-2 · Quads + glutes + adductors + core",
      cue: "<strong>Break BELOW parallel. Big breath, brace core. Knees track over toes.</strong> 3s eccentric, 1s pause in the hole. Add 5kg when you hit 6 on all sets." },
    { name: "Barbell Romanian Deadlift", equip: "Barbell · Overhand Grip · STRENGTH", sets: 3, reps: "6-8", tempo: "3-1-1-0", rest: 120,
      muscles: "RIR 1-2 · Hamstrings · glute max · erectors · grip",
      cue: "<strong>Hinge at hips, bar drags down thighs. Stop at mid-shin — feel the DEEP hamstring stretch.</strong> Squeeze glutes to lockout. THE mass builder for the entire posterior chain. Add 5kg when you hit 8 on all sets." },
    { name: "Leg Press (narrow stance, quad focus)", equip: "45° Leg Press Machine · Feet Low + Narrow", sets: 3, reps: "10-12", tempo: "3-0-1-1", rest: 90,
      muscles: "Quads (all 4 heads) · minimal glute",
      cue: "<strong>Feet LOW and NARROW on platform — this maximizes quad stretch.</strong> Go deep, 3s eccentric. Don't lock knees at top. <em style=\"color:var(--muted)\">Alt: Hack Squat</em>" },
    { name: "Seated Leg Curl", equip: "Seated Leg Curl Machine", sets: 2, reps: "10-12", tempo: "3-0-1-2", rest: 90,
      muscles: "Hamstrings (knee flexion · deep stretch)",
      cue: "<strong>Seated position pre-stretches hamstrings at the hip.</strong> Control the eccentric 3s, squeeze 2s at full contraction. Final set: partial reps to failure." },
    { name: "Machine Hip Adduction", equip: "Adductor Machine", sets: 2, reps: "12-15", tempo: "2-0-1-2", rest: 60,
      muscles: "Adductor magnus · longus · brevis · gracilis",
      cue: "<strong>Full stretch on eccentric — let legs go wide. Squeeze 2s at close.</strong> Adductors support squat and deadlift stability. <em style=\"color:var(--muted)\">Alt: Cossack Squat (hold DB at chest)</em>" },
    { name: "Standing Calf Raise (machine)", equip: "Standing Calf Machine or Smith", sets: 4, reps: "8-10", tempo: "2-2-1-2", rest: 60,
      muscles: "Gastrocnemius (straight knee = gastroc dominant)",
      cue: "<strong>FULL deep stretch 2s at bottom. Squeeze hard 2s at top. Knees LOCKED straight.</strong> Heavy and controlled." },
    { name: "Seated Calf Raise", equip: "Seated Calf Machine", sets: 2, reps: "15-20", tempo: "2-2-1-1", rest: 60,
      muscles: "Soleus (bent knee isolates soleus)",
      cue: "<strong>Higher reps — soleus is predominantly slow-twitch.</strong> Full ROM. Soleus pushes gastroc OUT = makes calves look bigger from the side." },
    { name: "Farmer's Walk (heavy DBs)", equip: "Heavy Dumbbells · Open Floor", sets: 3, reps: "30-40 m", tempo: "steady", rest: 60,
      muscles: "Full core under load · grip · traps · obliques",
      cue: "<strong>Grab the HEAVIEST DBs you can hold. Walk 40m with perfect upright posture.</strong> Core, grip, traps, everything. Builds functional core strength + forearms. <span class=\"ttag\" style=\"background:rgba(127,212,236,0.15);color:var(--teal);border-color:rgba(127,212,236,0.3);\">CORE</span>" },
    { name: "Dead Bug", equip: "Mat · Bodyweight", sets: 2, reps: "8 each side", tempo: "2-1-1-0", rest: 30,
      muscles: "TVA · deep core · anti-extension",
      cue: "<strong>Lower back GLUED to floor. Extend opposite arm + leg slowly.</strong> Exhale hard as you extend. Teaches bracing under load — directly improves your squat brace. <span class=\"ttag\" style=\"background:rgba(127,212,236,0.15);color:var(--teal);border-color:rgba(127,212,236,0.3);\">CORE</span>" },
    { name: "Pallof Press (cable)", equip: "Cable · D-Handle · Chest Height", sets: 2, reps: "12 each side", tempo: "2-2-1-0", rest: 30,
      muscles: "Obliques · TVA · anti-rotation",
      cue: "<strong>Press handle out from chest, hold 2s. Resist the cable pulling you to rotate.</strong> Anti-rotation strength protects your spine during heavy squats and deadlifts. <span class=\"ttag\" style=\"background:rgba(127,212,236,0.15);color:var(--teal);border-color:rgba(127,212,236,0.3);\">CORE</span>" },
    { name: "Wrist Curl + Reverse Wrist Curl (superset)", equip: "EZ Bar or DBs · Seated · Forearms on Thighs", sets: 2, reps: "15-20 each", tempo: "2-0-1-1", rest: 45,
      muscles: "Forearm flexors (wrist curl) + forearm extensors (reverse) — THICK FOREARMS",
      cue: "<strong>Sit on bench, forearms resting on thighs, wrists hanging off knees.</strong> Curl wrists UP for 15 reps → immediately flip to overhand and curl for 15 reps. Full ROM — let the bar roll to fingertips on flexor curls for extra range. These build the actual forearm MASS that grips can't. <span class=\"ttag\" style=\"background:rgba(177,135,255,0.15);color:#b187ff;border-color:rgba(177,135,255,0.3);\">V-TAPER</span>" }
  ] },
  'upper-b': { dur: "80 MIN", ex: [
    { name: "Chest-Supported Row (machine or DB)", equip: "Chest-Supported Row Machine or Incline Bench + DBs · STRENGTH", sets: 4, reps: "8-10", tempo: "2-1-1-0", rest: 120,
      muscles: "RIR 1-2 · Mid/upper back · rhomboids · lats · rear delts",
      cue: "<strong>Chest pad eliminates lower back fatigue — 100% back isolation (9.7/10 vs BB row 2/10).</strong> Squeeze scapulae hard at top 1s. No momentum possible = pure back contraction. <em style=\"color:var(--muted)\">Alt: BB Bent-Over Row</em>" },
    { name: "Weighted Chin-Ups (supinated grip)", equip: "Pull-up Bar + Dip Belt", sets: 4, reps: "6-8", tempo: "3-0-1-1", rest: 120,
      muscles: "Lats · biceps long head · lower traps · rhomboids",
      cue: "<strong>Dead hang between reps — full lat stretch. Chest to bar. Drive elbows down and back.</strong> Supinated grip recruits biceps heavily. <em style=\"color:var(--muted)\">Alt: Wide-Grip Lat Pulldown (overhand, V-TAPER width)</em>" },
    { name: "Incline Dumbbell Press (30°)", equip: "DBs · 30° Incline Bench", sets: 3, reps: "8-10", tempo: "3-0-1-1", rest: 90,
      muscles: "Upper chest (clavicular head) · anterior delt",
      cue: "<strong>30° incline only — higher shifts to delt.</strong> Deep stretch at bottom, squeeze pecs 1s at top. Builds the upper chest shelf." },
    { name: "Straight-Arm Cable Pulldown", equip: "Cable · Lat Bar · High Pulley", sets: 2, reps: "12-15", tempo: "2-0-1-2", rest: 60,
      muscles: "Lats (pure isolation) · teres major — V-TAPER WINGS",
      cue: "<strong>Arms nearly straight, slight elbow bend. Pull bar to thighs in an arc.</strong> Pure lat isolation with ZERO bicep involvement. This is the exercise that builds the wing spread for V-taper. Lean slightly forward. <span class=\"ttag\" style=\"background:rgba(177,135,255,0.15);color:#b187ff;border-color:rgba(177,135,255,0.3);\">V-TAPER</span>" },
    { name: "High-to-Low Cable Fly", equip: "Cable · D-Handles · High Pulleys", sets: 2, reps: "12-15", tempo: "2-0-1-2", rest: 60,
      muscles: "Lower pec (sternal head) · inner chest squeeze — chest: 12 sets/week",
      cue: "<strong>Cables set HIGH. Bring handles down and together at hip level.</strong> Squeeze at the bottom 2s — you should feel the LOWER CHEST fire. Second chest day of the week, three days after bench. Pulleys are already up from the pulldown. <em style=\"color:var(--muted)\">Alt: Decline DB Fly</em>" },
    { name: "Reverse Pec Deck Fly", equip: "Pec Deck Machine · Facing the pad", sets: 3, reps: "12-15", tempo: "2-0-1-2", rest: 60,
      muscles: "Posterior delt · infraspinatus · teres minor — 3D SHOULDERS",
      cue: "<strong>Face the pad, chest against it, handles at shoulder height.</strong> Lead with your elbows and open wide, squeeze 2s. Keep your shoulders down so your traps do not take over. This + Face Pulls on Mon = 6 sets rear delts/week. <em style=\"color:var(--muted)\">Alt: Standing Cable Reverse Fly</em>" },
    { name: "Single-Arm Cable Lateral Raise (behind body)", equip: "Cable · Low Pulley · One Arm at a Time", sets: 3, reps: "12-15 each", tempo: "2-0-1-2", rest: 60,
      muscles: "Lateral (medial) delt — CAPPED SHOULDERS",
      cue: "<strong>Stand sideways, cable crosses BEHIND your body.</strong> Lead with elbow, pinky tilted up, hold peak 2s. Best resistance curve for lateral delts. 3 sets here + 3 Mon = 6 sets/week." },
    { name: "Incline Dumbbell Curl (45° bench)", equip: "DBs · 45° Incline Bench", sets: 3, reps: "10-12", tempo: "3-0-1-0", rest: 60,
      muscles: "Biceps LONG HEAD (outer, stretch position) — PEAK",
      cue: "<strong>Let arms hang BEHIND torso — that's the whole point.</strong> Maximum long head stretch = the bicep peak. Slow 3s eccentric. <em style=\"color:var(--muted)\">Alt: Bayesian Curl (cable)</em>" },
    { name: "Hammer Curl (alternating)", equip: "Dumbbells · Standing · Neutral Grip", sets: 2, reps: "10-12", tempo: "2-0-1-1", rest: 60,
      muscles: "Brachialis · brachioradialis · biceps long head — ARM THICKNESS",
      cue: "<strong>Neutral (hammer) grip. No swing. Squeeze at top 1s.</strong> The brachialis sits UNDER the bicep and pushes it UP — makes your arms look thick from the front. This + incline curls = complete arm development." },
    { name: "Dumbbell Shrugs (heavy)", equip: "Heavy DBs · Standing", sets: 3, reps: "10-12", tempo: "2-0-1-2", rest: 60,
      muscles: "Upper traps — THICK YOKE",
      cue: "<strong>Shrug STRAIGHT UP — not back, not rolling. Squeeze traps 2s at top.</strong> Go heavy." },
    { name: "Reverse Crunch (decline bench)", equip: "Decline Bench or Flat Bench", sets: 2, reps: "15-20", tempo: "2-0-1-1", rest: 30,
      muscles: "Lower rectus abdominis · TVA · hip flexors",
      cue: "<strong>Curl pelvis UP toward ribcage — don't just lift legs.</strong> Squeeze lower abs hard at top 1s. Decline version adds resistance. The key is POSTERIOR PELVIC TILT at the top. <span class=\"ttag\" style=\"background:rgba(127,212,236,0.15);color:var(--teal);border-color:rgba(127,212,236,0.3);\">CORE</span>" }
  ] },
  'lower-b': { dur: "70 MIN", ex: [
    { name: "Bulgarian Split Squat (dumbbells)", equip: "DBs · Flat Bench · STRENGTH", sets: 3, reps: "8-10 each", tempo: "3-0-1-0", rest: 90,
      muscles: "RIR 1-2 · Quads · VMO · glute medius · hip stabilizers",
      cue: "<strong>Rear foot on bench. Upright torso = quad focus.</strong> Knee tracks over 2nd toe. Go deep until rear knee nearly touches floor. Fixes imbalances AND builds the teardrop VMO. <em style=\"color:var(--muted)\">Alt: Walking Lunges</em>" },
    { name: "Single-Leg Romanian Deadlift (dumbbell)", equip: "Dumbbell · Single Leg Stance", sets: 3, reps: "8-10 each", tempo: "3-1-1-0", rest: 90,
      muscles: "Hamstrings proximal · glute max · hip stabilizers · balance",
      cue: "<strong>DB in opposite hand to working leg. Hinge at the hip, free leg goes straight back.</strong> Feel the DEEP hamstring stretch. Unilateral hinge builds stability + fixes imbalances. <em style=\"color:var(--muted)\">Alt: Bilateral BB RDL (lighter)</em>" },
    { name: "Leg Extension", equip: "Leg Extension Machine", sets: 3, reps: "12-15", tempo: "2-0-1-2", rest: 60,
      muscles: "Rectus femoris · quads (peak contraction)",
      cue: "<strong>Full lockout — squeeze quads 2s. Slow eccentric.</strong> Toes pointed slightly out to bias VMO (teardrop). Final set: myo-rep. <span class=\"ttag tt-myo\">MYO-REPS</span>" },
    { name: "Seated Leg Curl", equip: "Seated Leg Curl Machine", sets: 3, reps: "10-12", tempo: "3-0-1-2", rest: 60,
      muscles: "Hamstrings (knee flexion · deep stretch)",
      cue: "<strong>Control the eccentric 3s, squeeze 2s at full contraction.</strong> Seated position pre-stretches hamstrings. Final set: partial reps to failure." },
    { name: "Hip Thrust (barbell)", equip: "Barbell · Flat Bench · Pad", sets: 3, reps: "10-12", tempo: "2-0-1-2", rest: 90,
      muscles: "Glute max (peak contraction) · hamstrings",
      cue: "<strong>Shoulder blades on bench. Drive through heels. Full hip extension, squeeze glutes HARD 2s at top.</strong> Chin tucked — no hyperextending the spine. Best glute isolation exercise. <em style=\"color:var(--muted)\">Alt: Glute-Focused Leg Press</em>" },
    { name: "Hip Abductor Machine", equip: "Abductor Machine", sets: 2, reps: "15-20", tempo: "2-0-1-2", rest: 60,
      muscles: "Glute medius · glute minimus · TFL",
      cue: "<strong>Lean slightly forward to bias glute medius over TFL.</strong> Glute medius creates the upper glute shelf. Improves squat stability. <em style=\"color:var(--muted)\">Alt: Side-Lying DB Hip Abduction</em>" },
    { name: "Standing Calf Raise (machine)", equip: "Standing Calf Machine or Smith", sets: 3, reps: "8-10", tempo: "2-2-1-2", rest: 60,
      muscles: "Gastrocnemius (straight knee = gastroc dominant)",
      cue: "<strong>FULL deep stretch 2s at bottom. Squeeze hard 2s at top. Knees LOCKED straight.</strong> Heavy and controlled." },
    { name: "Lying Leg Raise (flat bench)", equip: "Flat Bench · Bodyweight", sets: 2, reps: "12-15", tempo: "2-0-1-1", rest: 30,
      muscles: "Lower rectus abdominis · TVA · hip flexors",
      cue: "<strong>Lie flat, hands grip bench edges. Raise legs to 90°, then CURL hips up off bench.</strong> Lower slowly. The hip curl at the top is what hits lower abs — just lifting legs is hip flexors. Progress to Hanging Leg Raise. <span class=\"ttag\" style=\"background:rgba(127,212,236,0.15);color:var(--teal);border-color:rgba(127,212,236,0.3);\">CORE</span>" },
    { name: "Cable Crunch (kneeling)", equip: "Cable · Rope · High Pulley", sets: 3, reps: "12-15", tempo: "2-0-1-2", rest: 30,
      muscles: "Rectus abdominis (upper emphasis)",
      cue: "<strong>Curl ribcage toward pelvis — spinal flexion only, NOT a hip hinge.</strong> Squeeze abs 2s at bottom. Heavy loaded abs = visible abs when you lean out. <span class=\"ttag\" style=\"background:rgba(127,212,236,0.15);color:var(--teal);border-color:rgba(127,212,236,0.3);\">CORE</span>" },
    { name: "Hyperextension (back extension)", equip: "Roman Chair / GHD · Bodyweight or Plate", sets: 2, reps: "12-15", tempo: "2-0-1-2", rest: 60,
      muscles: "Erector spinae · glutes · hamstrings — LOWER BACK STRENGTH",
      cue: "<strong>Control the negative — no flopping. Hinge at hips, not rounding spine.</strong> Squeeze glutes AND erectors at the top 2s. Progress by holding plate at chest. This builds the lower back strength that protects your spine during squats and deadlifts. <em style=\"color:var(--muted)\">Alt: Reverse Hyper (if available)</em>" }
  ] },
  'boxing': { dur: "45-60 MIN", ex: [
  ] },
  'db-home': { dur: "45 MIN", ex: [
    { name: "DB Goblet Squat", equip: "Single Dumbbell · Held at Chest", sets: 3, reps: "12-15", tempo: "3-1-1-0", rest: 60,
      muscles: "Quads · glutes · core · adductors",
      cue: "<strong>Hug the DB at chest. Elbows between knees at the bottom.</strong> Go ATG (ass to grass). The front load forces upright torso and hammers quads + core simultaneously." },
    { name: "DB Single-Leg RDL", equip: "Single Dumbbell · Opposite Hand", sets: 3, reps: "10 each", tempo: "3-0-1-0", rest: 60,
      muscles: "Hamstrings · glute max · hip stabilizers",
      cue: "<strong>DB in opposite hand. Hinge at the hip, free leg straight back.</strong> Touch DB to floor if flexibility allows. This is your hamstring + glute builder at home." },
    { name: "DB Floor Press", equip: "Dumbbells · Floor · Supine", sets: 3, reps: "10-12", tempo: "2-1-1-0", rest: 60,
      muscles: "Chest · anterior delt · triceps",
      cue: "<strong>Lie on floor, knees bent. Press DBs up. Floor stops elbows = reduced ROM but SAFER for shoulders.</strong> Pause 1s at floor to kill momentum. Great home bench replacement." },
    { name: "DB One-Arm Row", equip: "Dumbbell · Bench or Chair", sets: 3, reps: "10-12 each", tempo: "2-1-1-0", rest: 60,
      muscles: "Lats · rhomboids · rear delt · biceps",
      cue: "<strong>Non-working hand on bench/chair. Pull DB to hip, squeeze scapula 1s.</strong> Drive elbow back, don't just curl. Best back exercise you can do with one DB." },
    { name: "DB Overhead Press (standing)", equip: "Dumbbells · Standing", sets: 3, reps: "10-12", tempo: "2-0-1-1", rest: 60,
      muscles: "Anterior delt · lateral delt · triceps · core (stabilizer)",
      cue: "<strong>Standing version forces core to stabilize. Press overhead, don't lock out fully.</strong> Controlled negative. Builds boulder shoulders at home." },
    { name: "DB Lateral Raise", equip: "Dumbbells · Standing", sets: 3, reps: "15-20", tempo: "2-0-1-2", rest: 45,
      muscles: "Lateral (medial) delt — CAPPED SHOULDERS",
      cue: "<strong>Slight lean forward. Raise to shoulder height, hold 2s.</strong> Light weight, high reps, maximum burn. Never skip lateral raises — they're the #1 visual shoulder builder." },
    { name: "DB Reverse Lunge", equip: "Dumbbells · Standing", sets: 3, reps: "10 each", tempo: "2-0-1-0", rest: 60,
      muscles: "Quads · glutes · hip stabilizers",
      cue: "<strong>Step BACK (not forward) — easier on knees and targets glutes more.</strong> Upright torso, front knee tracks over toes. Longer step = more glute, shorter = more quad." },
    { name: "DB Hammer Curl", equip: "Dumbbells · Standing · Neutral Grip", sets: 3, reps: "12", tempo: "2-0-1-1", rest: 45,
      muscles: "Brachialis · biceps · forearms",
      cue: "<strong>Neutral grip (palms face each other). No swing.</strong> Hits brachialis for arm thickness. Combined with overhead extension = complete arm work at home." },
    { name: "DB Overhead Tricep Extension", equip: "Single Dumbbell · Two Hands", sets: 3, reps: "12-15", tempo: "3-0-1-1", rest: 45,
      muscles: "Triceps long head · medial head",
      cue: "<strong>Both hands hold ONE DB overhead. Lower behind head for deep long head stretch.</strong> 3s eccentric. The long head is 60% of your tricep — this is the mass builder." },
    { name: "Dead Bug", equip: "Floor · Bodyweight", sets: 3, reps: "10 each side", tempo: "2-1-1-0", rest: 30,
      muscles: "TVA · deep core · anti-extension",
      cue: "<strong>Lower back GLUED to floor. Opposite arm + leg extend slowly.</strong> The best core exercise you can do at home with zero equipment. Exhale hard as you extend. <span class=\"ttag\" style=\"background:rgba(127,212,236,0.15);color:var(--teal);border-color:rgba(127,212,236,0.3);\">CORE</span>" }
  ] }
};

/* warm-up, finish and cool-down for each day. items: [what, how much] */
const NOTES = {
  'upper-a': {"sections": [{"h": "WARM-UP · 8 MIN", "items": [["Band Pull-Aparts", "2 × 15, rotator cuff + scapular retraction"], ["Band External Rotations", "2 × 12 each, rotator cuff activation"], ["Push-Ups", "2 × 10, activate chest, serratus, triceps"], ["Bench Ramp: bar×10 → 50%×6 → 70%×3 → 85%×2", "prime for heavy pressing"]]}], "finish": "15-20 min incline walk @ 10-12% grade immediately after. Non-negotiable.", "cool": ["Chest Doorway Stretch 30s each", "Overhead Tricep Stretch 30s each", "Cross-Body Shoulder Stretch 30s each", "Neck Tilt 20s each side"]},
  'lower-a': {"sections": [{"h": "WARM-UP · 10 MIN", "items": [["5 min Incline Walk or Rower", "general warm-up"], ["90/90 Hip Switches", "2 × 8 each side, hip internal/external rotation mobility"], ["Wall Ankle Mobilizations", "2 × 10 each side, knee-to-wall dorsiflexion — deeper squat depth"], ["Glute Bridge + Clamshell", "1 × 12 each, activate glute max + medius"], ["Squat Ramp: bar×10 → 40%×8 → 60%×5 → 80%×3", "groove pattern, prep CNS"]]}], "finish": "15-20 min incline walk @ 10-12% grade immediately after. Non-negotiable.", "cool": ["Standing Quad Stretch 30s each", "Seated Hamstring Stretch 30s each", "Pigeon Stretch 45s each side", "Standing Calf Stretch 30s each", "Couch Stretch 45s each side"]},
  'upper-b': {"sections": [{"h": "WARM-UP · 8 MIN", "items": [["Dead Hangs", "2 × 20s, decompress spine, stretch lats"], ["Scapular Pull-Ups", "2 × 8, activate lower traps, serratus"], ["Light Band Rows", "2 × 12, prime rhomboids + rear delts"], ["Row Ramp: light→moderate for 2 × 6", "prime pulling muscles"]]}], "finish": "15-20 min incline walk @ 10-12% grade immediately after. Non-negotiable.", "cool": ["Overhead Lat Stretch 30s each", "Dead Hang 30-45s", "Bicep Wall Stretch 30s each", "Seated Spinal Twist 30s each side"]},
  'lower-b': {"sections": [{"h": "WARM-UP · 10 MIN", "items": [["5 min Incline Walk or Bike", "elevate core temp, blood to legs"], ["90/90 Hip Switches", "2 × 8 each side, hip internal/external rotation mobility"], ["Wall Ankle Mobilizations", "2 × 10 each side, knee-to-wall dorsiflexion — deeper split squat depth"], ["Bodyweight Squat", "2 × 12, open hips, practice depth"], ["Leg Swings", "front/back + lateral) — 10 each leg (dynamic hip mobility"], ["Glute Bridge", "2 × 10, activate glutes"]]}], "finish": "15-20 min incline walk @ 10-12% grade immediately after. Non-negotiable.", "cool": ["Standing Quad Stretch 30s each", "Seated Hamstring Stretch 30s each", "Pigeon Stretch 45s each side", "Standing Calf Stretch 30s each", "90/90 Hip Stretch 30s each"]},
  'boxing': {"sections": [{"h": "WHAT TO FOCUS ON", "items": [["Keep your guard up", "shoulders burn, that's the point"], ["Rotate from the hips on every punch", "this is core work"], ["Stay light on your feet", "bounce, move, don't be flat-footed"], ["Push the pace during pad/bag rounds", "this replaces your incline walk"]]}, {"h": "AFTER CLASS", "items": [["Skip the incline walk today", "boxing IS your cardio"], ["Stretch shoulders, hip flexors, calves", "5 min"], ["Hydrate extra", "you'll sweat more than a lifting session"]]}]},
  'rest-wed': {"sections": [{"h": "FOAM ROLL · 5 MIN", "items": [["Quads", "1 min"], ["IT Band", "1 min"], ["Hamstrings", "1 min"], ["Upper Back / T-Spine", "1 min"], ["Lats", "1 min"]]}, {"h": "DYNAMIC MOBILITY · 10 MIN", "items": [["World's Greatest Stretch", "5 reps each side"], ["90/90 Hip Switches", "2 × 8 each side"], ["Wall Ankle Mobilizations", "2 × 10 each side"], ["Cat-Cow + Thoracic Rotations", "2 min"], ["Shoulder Pass-Throughs", "2 × 10"], ["Deep Squat Hold", "2 × 30s"]]}, {"h": "STATIC STRETCHING · 5 MIN", "items": [["Pigeon Stretch", "60s each side"], ["Couch Stretch", "60s each side"], ["Chest Doorway Stretch", "45s each side"], ["Dead Hang", "2 × 30s"]]}]},
};

const SUPPS = [
  {"id": "d0", "n": "MB Performance Whey", "d": "2 scoops · post-workout (in Meal 1)", "w": 0, "at": 0},
  {"id": "d1", "n": "Creatine Monohydrate", "d": "5g/day · post-workout", "w": 0, "at": 0},
  {"id": "d2", "n": "Vitamin D3", "d": "60,000 IU · once weekly", "w": 1, "at": 0},
  {"id": "d3", "n": "Omega-3 (Fish Oil)", "d": "Daily · after Meal 1", "w": 0, "at": 0},
];

const RULES = {
  do: [
    "Weigh chicken raw and measure oil with a spoon",
    "Hit protein target every single day",
    "Progressive overload even in a cut",
    "Walk 8,000-10,000 steps daily",
    "Weigh daily, track weekly average",
    "Monthly progress photos",
    "Sleep 7-9 hours non-negotiable",
    "Hit 40g+ fibre daily (fibre bowl, jonna/ragi, munagakaya, jamakaya)",
    "Drink 3.5-4L water daily (more on training days — also flushes uric acid)",
    "Carb cycle: +30g carbs on training days, -30g on rest days",
    "Stay patient - 32 weeks transforms physique completely"
],
  dont: [
    "Crash diet below 1,800 kcal",
    "Do HIIT during cut phases — save conditioning for bulk phase (WK 25+) when recovery supports it",
    "Skip lifting if tired - reduced beats none",
    "Cheat meals on weekends",
    "Weigh after meals or post-training",
    "Cut carbs to zero",
    "Skip deload weeks (WK 7, 14 and 20 are mandatory)",
    "Push max volume during deep deficit — drop last set of isolations when fatigued",
    "Eat high-purine foods in large amounts (red meat, organ meat, shellfish, sardines, anchovies) — triggers uric acid flare-ups",
    "Panic when scale stalls 1-2 weeks"
]
};

/* YouTube ids */
const VIDEOS = {
  "Barbell Flat Bench Press": "4Y2ZdHCOXok",
  "Incline Dumbbell Press (30°)": "8iPEnn-ltC8",
  "Single-Arm Cable Lateral Raise (behind body)": "CVXfAx42wfw",
  "Overhead Cable Tricep Extension (rope)": "GzmlxvSFE7A",
  "Cable Crunch (kneeling)": "AV5PmZJIrrw",
  "Reverse Pec Deck Fly": "v0rJuhEa59c",
  "Incline Dumbbell Curl (45° bench)": "rAx_tf13V5k",
  "Barbell Back Squat (high bar)": "jb6AyMlVDuI",
  "Leg Extension": "YyvSfVjQeL0",
  "Bulgarian Split Squat (dumbbells)": "Ozv-OPuVw6A",
  "Standing Calf Raise (machine)": "YMmgqO8Jo-k",
  "Seated Calf Raise": "SorIB5_zO9A",
  "Seated Leg Curl": "vl5nUdE9mWM",
  "Hip Abductor Machine": "OjI5OpV6IWA",
  "Machine Hip Adduction": "MLBm7i341Rw",
  "Weighted Chin-Ups (supinated grip)": "qV7vOUcUfD4",
  "Seated Cable Row": "GZbfZ033f74",
  "Cable Face Pull (rope, high)": "0Po47vvj9g4",
  "Farmer's Walk (heavy DBs)": "rt17lmnaLSM",
  "Pec Deck Fly": "ze4JaQCcGLg",
  "Leg Press (narrow stance, quad focus)": "Zp26q4BY5HE",
  "Single-Leg Romanian Deadlift (dumbbell)": "bIhCPjmOyRg",
  "High-to-Low Cable Fly": "Iwe6AmxVf7o",
  "Cable Pushdown (V-bar)": "e0FrR9V0HEI",
  "Straight-Arm Cable Pulldown": "gw1Icvl_KpM",
  "Hammer Curl (alternating)": "TwD-YGVP4Bk",
  "Reverse EZ Bar Curl": "nRgxYX2Ve9w",
  "Reverse Crunch (decline bench)": "hyv14e2QDq0",
  "Lying Leg Raise (flat bench)": "JB2oyawG9KI",
  "Dead Bug": "g_BYB0R-4Ts",
  "Pallof Press (cable)": "AH_QZLm_0-s",
  "Hip Thrust (barbell)": "xDmFkJxPzeM",
  "DB Goblet Squat": "MeIiIdhvXT4",
  "DB Floor Press": "uUGDRwge4F8",
  "DB One-Arm Row": "pYcpY20QaE8",
  "DB Overhead Press (standing)": "qitQHqNZbeM",
  "DB Reverse Lunge": "1xMaFs0L3ao",
  "DB Overhead Tricep Extension": "6SS6K3lAwZ8",
};

const NUTRITION = {
  "p1": {
    label: "Phase 01 · Aggressive Cut",
    weeks: "WK 1-4",
    cal: 2380,
    protein: 215,
    fat: 97,
    carbs: 163,
    meals: [
      {
        time: "10:15 AM",
        name: "Meal 1: Post-Workout Fibre Bowl",
        desc: "2 scoops MB Performance Whey in water · 20g Chia (soaked overnight) · 20g Flax seeds · 30g + 10g Mixed berries + kishmish · 100g Skyr yogurt · 20g Muesli · 18g Sunflower + pumpkin + watermelon seeds (6g each) · 12-15 Almonds (~17g)",
        macros: "P: 79g | C: 56g | F: 36g | 850 kcal"
      },
      {
        time: "2:00 PM",
        name: "Meal 2: Telugu Lunch",
        desc: "350g raw Kodi — kura / gongura / nalla karam / karivepaku · 1 tsp (5g) Oil for the kodi · ~150g Onion + tomato masala base · 1 (40g flour) Jonna rotte or sajja rotte · 150g Koora, cooked in 1/2 tsp oil · 1 tbsp Gongura or tomato pachadi · 100g Perugu (curd) · 1 (~100g) Jamakaya (guava) after lunch",
        macros: "P: 93g | C: 65g | F: 25g | 865 kcal"
      },
      {
        time: "7:30 PM",
        name: "Meal 3: Dinner (egg days)",
        desc: "6 whole Eggs — guddu pulusu / bhurji / boiled with karam · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil. Paneer days (Wed/Sat/Sun): 200g High-protein paneer — paneer kura / mirchi fry · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil.",
        macros: "P: 43g | C: 42g | F: 36g | 665 kcal"
      }
    ],
    note: "Foundation. Train fasted (or black coffee). Pappu 3 days/week in place of the rotte. Expect 0.6-0.8 kg/week down. Full recipes + rotation: tap \"Open Telangana diet chart\"."
  },
  "p2": {
    label: "Phase 02 · Cut + Hypertrophy",
    weeks: "WK 5-8",
    cal: 2470,
    protein: 216,
    fat: 97,
    carbs: 186,
    meals: [
      {
        time: "8:00 AM",
        name: "Pre-Workout",
        desc: "1 (~100g) Arati pandu (banana) — 30 min before training",
        macros: "P: 1g | C: 23g | F: 0g | 90 kcal"
      },
      {
        time: "10:15 AM",
        name: "Meal 1: Post-Workout Fibre Bowl",
        desc: "2 scoops MB Performance Whey in water · 20g Chia (soaked overnight) · 20g Flax seeds · 30g + 10g Mixed berries + kishmish · 100g Skyr yogurt · 20g Muesli · 18g Sunflower + pumpkin + watermelon seeds (6g each) · 12-15 Almonds (~17g)",
        macros: "P: 79g | C: 56g | F: 36g | 850 kcal"
      },
      {
        time: "2:00 PM",
        name: "Meal 2: Telugu Lunch",
        desc: "350g raw Kodi — kura / gongura / nalla karam / karivepaku · 1 tsp (5g) Oil for the kodi · ~150g Onion + tomato masala base · 1 (40g flour) Jonna rotte or sajja rotte · 150g Koora, cooked in 1/2 tsp oil · 1 tbsp Gongura or tomato pachadi · 100g Perugu (curd) · 1 (~100g) Jamakaya (guava) after lunch",
        macros: "P: 93g | C: 65g | F: 25g | 865 kcal"
      },
      {
        time: "7:30 PM",
        name: "Meal 3: Dinner (egg days)",
        desc: "6 whole Eggs — guddu pulusu / bhurji / boiled with karam · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil. Paneer days (Wed/Sat/Sun): 200g High-protein paneer — paneer kura / mirchi fry · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil.",
        macros: "P: 43g | C: 42g | F: 36g | 665 kcal"
      }
    ],
    note: "Volume goes up, so fuel the session. Only change: 1 banana 30 min before training. Everything else stays. Full recipes + rotation: tap \"Open Telangana diet chart\"."
  },
  "p3": {
    label: "Phase 03 · Diet Break",
    weeks: "WK 9-10",
    cal: 2835,
    protein: 229,
    fat: 103,
    carbs: 250,
    meals: [
      {
        time: "8:00 AM",
        name: "Pre-Workout",
        desc: "1 (~100g) Arati pandu (banana) — 30 min before training",
        macros: "P: 1g | C: 23g | F: 0g | 90 kcal"
      },
      {
        time: "10:15 AM",
        name: "Meal 1: Post-Workout Fibre Bowl",
        desc: "2 scoops MB Performance Whey in water · 20g Chia (soaked overnight) · 20g Flax seeds · 30g + 10g Mixed berries + kishmish · 100g Skyr yogurt · 20g Muesli · 18g Sunflower + pumpkin + watermelon seeds (6g each) · 12-15 Almonds (~17g)",
        macros: "P: 79g | C: 56g | F: 36g | 850 kcal"
      },
      {
        time: "2:00 PM",
        name: "Meal 2: Telugu Lunch",
        desc: "350g raw Kodi — kura / gongura / nalla karam / karivepaku · 1 tsp (5g) Oil for the kodi · ~150g Onion + tomato masala base · 1 (40g flour) Jonna rotte or sajja rotte · 150g cooked Annam (sona masoori) · 1 katori Pappu (35g dry moong/toor) + 1 tsp neyyi tadka · 150g Koora, cooked in 1/2 tsp oil · 1 tbsp Gongura or tomato pachadi · 100g Perugu (curd) · 1 (~100g) Jamakaya (guava) after lunch",
        macros: "P: 105g | C: 129g | F: 31g | 1230 kcal"
      },
      {
        time: "7:30 PM",
        name: "Meal 3: Dinner (egg days)",
        desc: "6 whole Eggs — guddu pulusu / bhurji / boiled with karam · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil. Paneer days (Wed/Sat/Sun): 200g High-protein paneer — paneer kura / mirchi fry · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil.",
        macros: "P: 43g | C: 42g | F: 36g | 665 kcal"
      }
    ],
    note: "Hormone + leptin reset. Annam back at lunch, pappu with neyyi daily. Scale will jump 1-2 kg from glycogen and water — that is not fat. Full recipes + rotation: tap \"Open Telangana diet chart\"."
  },
  "p4": {
    label: "Phase 04 · Moderate Cut",
    weeks: "WK 11-17",
    cal: 2470,
    protein: 216,
    fat: 97,
    carbs: 186,
    meals: [
      {
        time: "8:00 AM",
        name: "Pre-Workout",
        desc: "1 (~100g) Arati pandu (banana) — 30 min before training",
        macros: "P: 1g | C: 23g | F: 0g | 90 kcal"
      },
      {
        time: "10:15 AM",
        name: "Meal 1: Post-Workout Fibre Bowl",
        desc: "2 scoops MB Performance Whey in water · 20g Chia (soaked overnight) · 20g Flax seeds · 30g + 10g Mixed berries + kishmish · 100g Skyr yogurt · 20g Muesli · 18g Sunflower + pumpkin + watermelon seeds (6g each) · 12-15 Almonds (~17g)",
        macros: "P: 79g | C: 56g | F: 36g | 850 kcal"
      },
      {
        time: "2:00 PM",
        name: "Meal 2: Telugu Lunch",
        desc: "350g raw Kodi — kura / gongura / nalla karam / karivepaku · 1 tsp (5g) Oil for the kodi · ~150g Onion + tomato masala base · 1 (40g flour) Jonna rotte or sajja rotte · 150g Koora, cooked in 1/2 tsp oil · 1 tbsp Gongura or tomato pachadi · 100g Perugu (curd) · 1 (~100g) Jamakaya (guava) after lunch",
        macros: "P: 93g | C: 65g | F: 25g | 865 kcal"
      },
      {
        time: "7:30 PM",
        name: "Meal 3: Dinner (egg days)",
        desc: "6 whole Eggs — guddu pulusu / bhurji / boiled with karam · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil. Paneer days (Wed/Sat/Sun): 200g High-protein paneer — paneer kura / mirchi fry · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil.",
        macros: "P: 43g | C: 42g | F: 36g | 665 kcal"
      }
    ],
    note: "Same plate as Phase 2. You are ~6-8 kg lighter, so the same food is now a smaller deficit. Strength block — heavy compounds, deload WK 14. Full recipes + rotation: tap \"Open Telangana diet chart\"."
  },
  "p5": {
    label: "Phase 05 · Slow Cut",
    weeks: "WK 18-24",
    cal: 2600,
    protein: 219,
    fat: 98,
    carbs: 215,
    meals: [
      {
        time: "8:00 AM",
        name: "Pre-Workout",
        desc: "1 (~100g) Arati pandu (banana) — 30 min before training",
        macros: "P: 1g | C: 23g | F: 0g | 90 kcal"
      },
      {
        time: "10:15 AM",
        name: "Meal 1: Post-Workout Fibre Bowl",
        desc: "2 scoops MB Performance Whey in water · 20g Chia (soaked overnight) · 20g Flax seeds · 30g + 10g Mixed berries + kishmish · 100g Skyr yogurt · 20g Muesli · 18g Sunflower + pumpkin + watermelon seeds (6g each) · 12-15 Almonds (~17g)",
        macros: "P: 79g | C: 56g | F: 36g | 850 kcal"
      },
      {
        time: "2:00 PM",
        name: "Meal 2: Telugu Lunch",
        desc: "350g raw Kodi — kura / gongura / nalla karam / karivepaku · 1 tsp (5g) Oil for the kodi · ~150g Onion + tomato masala base · 1 (40g flour) Jonna rotte or sajja rotte · 100g cooked Annam (sona masoori) · 150g Koora, cooked in 1/2 tsp oil · 1 tbsp Gongura or tomato pachadi · 100g Perugu (curd) · 1 (~100g) Jamakaya (guava) after lunch",
        macros: "P: 95g | C: 94g | F: 25g | 995 kcal"
      },
      {
        time: "7:30 PM",
        name: "Meal 3: Dinner (egg days)",
        desc: "6 whole Eggs — guddu pulusu / bhurji / boiled with karam · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil. Paneer days (Wed/Sat/Sun): 200g High-protein paneer — paneer kura / mirchi fry · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil.",
        macros: "P: 43g | C: 42g | F: 36g | 665 kcal"
      }
    ],
    note: "Peak hypertrophy volume. 100g annam joins the lunch rotte for training carbs. Deload WK 20. Weekly refeed day = Phase 3 menu. Full recipes + rotation: tap \"Open Telangana diet chart\"."
  },
  "p6": {
    label: "Phase 06 · Mini Bulk",
    weeks: "WK 25-28",
    cal: 2960,
    protein: 241,
    fat: 105,
    carbs: 264,
    meals: [
      {
        time: "8:00 AM",
        name: "Pre-Workout",
        desc: "1 (~100g) Arati pandu (banana) — 30 min before training",
        macros: "P: 1g | C: 23g | F: 0g | 90 kcal"
      },
      {
        time: "10:15 AM",
        name: "Meal 1: Post-Workout Fibre Bowl",
        desc: "2 scoops MB Performance Whey in water · 20g Chia (soaked overnight) · 20g Flax seeds · 30g + 10g Mixed berries + kishmish · 100g Skyr yogurt · 20g Muesli · 18g Sunflower + pumpkin + watermelon seeds (6g each) · 12-15 Almonds (~17g)",
        macros: "P: 79g | C: 56g | F: 36g | 850 kcal"
      },
      {
        time: "2:00 PM",
        name: "Meal 2: Telugu Lunch",
        desc: "400g raw Kodi — kura / gongura / nalla karam / karivepaku · 1 tsp (5g) Oil for the kodi · ~150g Onion + tomato masala base · 1 (40g flour) Jonna rotte or sajja rotte · 200g cooked Annam (sona masoori) · 1 katori Pappu (35g dry moong/toor) + 1 tsp neyyi tadka · 150g Koora, cooked in 1/2 tsp oil · 1 tbsp Gongura or tomato pachadi · 100g Perugu (curd) · 1 (~100g) Jamakaya (guava) after lunch",
        macros: "P: 118g | C: 143g | F: 32g | 1355 kcal"
      },
      {
        time: "7:30 PM",
        name: "Meal 3: Dinner (egg days)",
        desc: "6 whole Eggs — guddu pulusu / bhurji / boiled with karam · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil. Paneer days (Wed/Sat/Sun): 200g High-protein paneer — paneer kura / mirchi fry · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil.",
        macros: "P: 43g | C: 42g | F: 36g | 665 kcal"
      }
    ],
    note: "Push the weights. Chicken to 400g raw (purine cap), 200g annam, pappu with neyyi daily. Sleep 8 hrs. Aim +0.25 kg/week max. Full recipes + rotation: tap \"Open Telangana diet chart\"."
  },
  "p7": {
    label: "Phase 07 · Recomposition",
    weeks: "WK 29-32",
    cal: 2835,
    protein: 229,
    fat: 103,
    carbs: 250,
    meals: [
      {
        time: "8:00 AM",
        name: "Pre-Workout",
        desc: "1 (~100g) Arati pandu (banana) — 30 min before training",
        macros: "P: 1g | C: 23g | F: 0g | 90 kcal"
      },
      {
        time: "10:15 AM",
        name: "Meal 1: Post-Workout Fibre Bowl",
        desc: "2 scoops MB Performance Whey in water · 20g Chia (soaked overnight) · 20g Flax seeds · 30g + 10g Mixed berries + kishmish · 100g Skyr yogurt · 20g Muesli · 18g Sunflower + pumpkin + watermelon seeds (6g each) · 12-15 Almonds (~17g)",
        macros: "P: 79g | C: 56g | F: 36g | 850 kcal"
      },
      {
        time: "2:00 PM",
        name: "Meal 2: Telugu Lunch",
        desc: "350g raw Kodi — kura / gongura / nalla karam / karivepaku · 1 tsp (5g) Oil for the kodi · ~150g Onion + tomato masala base · 1 (40g flour) Jonna rotte or sajja rotte · 150g cooked Annam (sona masoori) · 1 katori Pappu (35g dry moong/toor) + 1 tsp neyyi tadka · 150g Koora, cooked in 1/2 tsp oil · 1 tbsp Gongura or tomato pachadi · 100g Perugu (curd) · 1 (~100g) Jamakaya (guava) after lunch",
        macros: "P: 105g | C: 129g | F: 31g | 1230 kcal"
      },
      {
        time: "7:30 PM",
        name: "Meal 3: Dinner (egg days)",
        desc: "6 whole Eggs — guddu pulusu / bhurji / boiled with karam · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil. Paneer days (Wed/Sat/Sun): 200g High-protein paneer — paneer kura / mirchi fry · 1/2 tsp Oil (non-stick pan) · ~75g Onion + tomato for pulusu / kura · 1 (40g flour) Ragi sangati · 150g Koora, cooked in 1/2 tsp oil.",
        macros: "P: 43g | C: 42g | F: 36g | 665 kcal"
      }
    ],
    note: "Maintenance — hold the line. Same plate as the diet break. Mixed rep ranges, waist should keep dropping while weight holds. Full recipes + rotation: tap \"Open Telangana diet chart\"."
  }
};

const GLOSSARY = [
  { term: 'Superset', hint: 'Two exercises, zero rest', def: 'Performing two exercises back-to-back with no rest between them. Saves time and increases metabolic stress. Rest only after completing both movements.' },
  { term: 'Drop Set', hint: 'Reduce weight, keep going', def: 'After reaching failure, immediately reduce the weight by 20-30% and continue the set to failure again. Maximizes muscle fiber recruitment and creates intense metabolic fatigue.' },
  { term: 'Myo-Reps', hint: 'Activation + mini sets', def: 'Do an activation set of 15-20 reps to near failure, rest 10 seconds, then do mini-sets of 3-5 reps with 10s rest until you can no longer match the target. Extremely time-efficient for hypertrophy.' },
  { term: 'RPE', hint: 'Rate of Perceived Exertion', def: 'A scale from 1-10 measuring how hard a set feels. RPE 8 means you had about 2 reps left in the tank. RPE 10 is absolute failure. Most working sets should be RPE 7-9.' },
  { term: 'Progressive Overload', hint: 'The #1 growth driver', def: 'Gradually increasing the demands on your muscles over time - more weight, more reps, more sets, or better form. Without progressive overload, muscles have no reason to grow.' },
  { term: 'Time Under Tension', hint: 'Slow and controlled', def: 'The total time a muscle is under load during a set. Controlling the eccentric (lowering) phase to 2-3 seconds increases TUT and stimulates more hypertrophy.' },
  { term: 'LISS Cardio', hint: 'Low Intensity Steady State', def: 'Cardio performed at 60-65% max heart rate for 30-45 minutes. Walking, cycling, or incline treadmill. Burns fat without impacting recovery from weight training.' },
  { term: 'Deload', hint: 'Strategic recovery week', def: 'A planned week of reduced training volume (typically 40-50% less) every 4-6 weeks. Allows joints, CNS, and muscles to fully recover. Gains often appear AFTER a deload.' },
  { term: 'Mind-Muscle Connection', hint: 'Think the muscle, feel the muscle', def: 'Consciously focusing on contracting the target muscle during each rep. Proven to increase muscle activation by up to 20%. Essential for isolation exercises.' },
  { term: 'Refeed Day', hint: 'Strategic high-carb day', def: 'A planned day of eating at maintenance calories with extra carbohydrates during a cut. Replenishes glycogen, boosts leptin, improves training performance, and provides psychological relief.' }
];

/* the muscle drawing. Each data-group is one muscle group */
const BODY = {
  front: `<svg class="fx-body" viewBox="0 0 460 760" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="muscleGradF" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#e8b88a"/><stop offset="50%" stop-color="#c98a5a"/><stop offset="100%" stop-color="#8a5a35"/></linearGradient><linearGradient id="muscleDeepF" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#b07248"/><stop offset="100%" stop-color="#704a2a"/></linearGradient></defs><g data-group="none"><ellipse cx="230" cy="55" rx="34" ry="42" class="skin"/><path d="M 200 38 Q 230 26 260 38 Q 262 50 258 60 L 202 60 Q 198 50 200 38 Z" fill="#1a1a1a" opacity="0.6"/><circle cx="218" cy="58" r="1.8" fill="#1a1a1a"/><circle cx="242" cy="58" r="1.8" fill="#1a1a1a"/><path d="M 222 75 Q 230 78 238 75" class="sep-fine"/></g><g data-group="none"><path d="M 210 92 Q 208 110 205 120 Q 230 128 255 120 Q 252 110 250 92 Z" class="muscle" style="fill: rgb(26, 26, 26); stroke: rgb(51, 51, 51);"/><path d="M 213 95 Q 218 115 225 122" class="sep"/><path d="M 247 95 Q 242 115 235 122" class="sep"/><line x1="230" y1="110" x2="230" y2="122" class="sep-fine"/></g><g data-group="traps"><path d="M 205 118 Q 165 125 145 145 Q 175 130 210 128 Z" class="muscle" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/><path d="M 255 118 Q 295 125 315 145 Q 285 130 250 128 Z" class="muscle" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/></g><g data-group="delts"><path d="M 145 145 Q 122 152 112 180 Q 108 200 118 215 Q 135 210 150 195 Q 158 175 155 155 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 1;"/><path d="M 315 145 Q 338 152 348 180 Q 352 200 342 215 Q 325 210 310 195 Q 302 175 305 155 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 1;"/><path d="M 125 165 Q 132 185 130 205" class="sep-fine"/><path d="M 140 158 Q 144 180 145 200" class="sep-fine"/><path d="M 335 165 Q 328 185 330 205" class="sep-fine"/><path d="M 320 158 Q 316 180 315 200" class="sep-fine"/><path d="M 155 158 Q 162 175 168 195" class="sep"/><path d="M 305 158 Q 298 175 292 195" class="sep"/><path d="M 112 180 Q 105 200 112 220 Q 118 218 120 200 Q 118 188 112 180 Z" class="muscle-deep" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 1;"/><path d="M 348 180 Q 355 200 348 220 Q 342 218 340 200 Q 342 188 348 180 Z" class="muscle-deep" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 1;"/></g><g data-group="chest"><path d="M 155 145 Q 195 138 226 148 L 228 175 Q 195 178 168 170 Q 158 155 155 145 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 305 145 Q 265 138 234 148 L 232 175 Q 265 178 292 170 Q 302 155 305 145 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 168 170 Q 195 175 226 172" class="sep"/><path d="M 292 170 Q 265 175 234 172" class="sep"/><path d="M 168 170 Q 165 195 170 215 Q 200 222 228 215 L 228 172 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 292 170 Q 295 195 290 215 Q 260 222 232 215 L 232 172 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 170 215 Q 175 230 195 232 Q 215 230 228 222 L 228 215 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 290 215 Q 285 230 265 232 Q 245 230 232 222 L 232 215 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 172 213 Q 200 226 226 220" class="sep"/><path d="M 288 213 Q 260 226 234 220" class="sep"/><line x1="230" y1="148" x2="230" y2="232" class="sep"/><path d="M 178 158 Q 200 165 222 162" class="sep-fine"/><path d="M 282 158 Q 260 165 238 162" class="sep-fine"/><path d="M 175 188 Q 200 198 225 192" class="sep-fine"/><path d="M 285 188 Q 260 198 235 192" class="sep-fine"/><path d="M 172 218 Q 195 232 220 228 L 228 222 Q 200 232 175 226 Z" class="shade"/><path d="M 288 218 Q 265 232 240 228 L 232 222 Q 260 232 285 226 Z" class="shade"/></g><g data-group="core"><path d="M 158 215 Q 150 245 158 275 L 168 275 L 168 215 Z" class="muscle-deep" style="fill: rgb(215, 219, 224); stroke: rgb(215, 219, 224); stroke-width: 0.8; opacity: 0.55;"/><path d="M 302 215 Q 310 245 302 275 L 292 275 L 292 215 Z" class="muscle-deep" style="fill: rgb(215, 219, 224); stroke: rgb(215, 219, 224); stroke-width: 0.8; opacity: 0.55;"/><path d="M 156 222 L 168 224" class="sep-fine"/><path d="M 154 235 L 168 237" class="sep-fine"/><path d="M 152 248 L 168 250" class="sep-fine"/><path d="M 154 261 L 168 262" class="sep-fine"/><path d="M 304 222 L 292 224" class="sep-fine"/><path d="M 306 235 L 292 237" class="sep-fine"/><path d="M 308 248 L 292 250" class="sep-fine"/><path d="M 306 261 L 292 262" class="sep-fine"/></g><g data-group="biceps"><path d="M 112 215 Q 100 240 100 275 Q 105 295 118 295 Q 125 280 128 250 Q 128 225 122 215 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 348 215 Q 360 240 360 275 Q 355 295 342 295 Q 335 280 332 250 Q 332 225 338 215 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 122 215 Q 132 235 135 268 Q 132 290 122 290 Q 125 275 128 250 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 338 215 Q 328 235 325 268 Q 328 290 338 290 Q 335 275 332 250 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><ellipse cx="115" cy="248" rx="6" ry="20" class="highlight" style="opacity: 0.3;"/><ellipse cx="345" cy="248" rx="6" ry="20" class="highlight" style="opacity: 0.3;"/><path d="M 122 220 Q 125 250 122 285" class="sep"/><path d="M 338 220 Q 335 250 338 285" class="sep"/><path d="M 135 218 Q 138 250 135 285" class="sep-fine"/><path d="M 325 218 Q 322 250 325 285" class="sep-fine"/><path d="M 100 270 Q 95 290 100 310 L 110 310 Q 105 290 105 275 Z" class="muscle-deep" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 360 270 Q 365 290 360 310 L 350 310 Q 355 290 355 275 Z" class="muscle-deep" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/></g><g data-group="triceps"><path d="M 95 218 Q 88 245 88 275 Q 92 295 100 295 Q 100 270 100 245 Q 98 228 95 218 Z" class="muscle-deep" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/><path d="M 365 218 Q 372 245 372 275 Q 368 295 360 295 Q 360 270 360 245 Q 362 228 365 218 Z" class="muscle-deep" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/></g><g data-group="forearms"><path d="M 100 295 Q 92 320 92 345 Q 100 348 108 340 Q 112 318 110 298 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/><path d="M 360 295 Q 368 320 368 345 Q 360 348 352 340 Q 348 318 350 298 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/><path d="M 110 295 Q 118 325 122 360 Q 115 370 105 365 Q 100 340 108 305 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/><path d="M 350 295 Q 342 325 338 360 Q 345 370 355 365 Q 360 340 352 305 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/><path d="M 105 360 Q 108 380 115 395" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/><path d="M 355 360 Q 352 380 345 395" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/><path d="M 105 305 Q 108 340 112 370" class="sep"/><path d="M 355 305 Q 352 340 348 370" class="sep"/><path d="M 100 335 Q 105 360 110 385" class="sep-fine"/><path d="M 360 335 Q 355 360 350 385" class="sep-fine"/><path d="M 100 340 Q 98 380 110 400 L 122 400 Q 124 365 115 345 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/><path d="M 360 340 Q 362 380 350 400 L 338 400 Q 336 365 345 345 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/></g><g data-group="none"><ellipse cx="115" cy="415" rx="14" ry="20" class="skin"/><ellipse cx="345" cy="415" rx="14" ry="20" class="skin"/><path d="M 108 428 L 106 440" class="sep-fine"/><path d="M 115 430 L 114 442" class="sep-fine"/><path d="M 122 428 L 124 440" class="sep-fine"/><path d="M 352 428 L 354 440" class="sep-fine"/><path d="M 345 430 L 346 442" class="sep-fine"/><path d="M 338 428 L 336 440" class="sep-fine"/></g><g data-group="core"><path d="M 198 232 Q 192 285 195 350 Q 205 365 230 365 Q 255 365 265 350 Q 268 285 262 232 Z" class="muscle" style="fill: rgb(215, 219, 224); stroke: rgb(215, 219, 224); stroke-width: 0.8; opacity: 0.55;"/><line x1="230" y1="232" x2="230" y2="365" class="sep"/><path d="M 198 252 Q 230 256 262 252" class="sep"/><path d="M 197 282 Q 230 286 263 282" class="sep"/><path d="M 196 312 Q 230 316 264 312" class="sep"/><path d="M 196 340 Q 230 344 264 340" class="sep-fine"/><ellipse cx="215" cy="244" rx="13" ry="7" class="highlight" style="opacity: 0.165;"/><ellipse cx="245" cy="244" rx="13" ry="7" class="highlight" style="opacity: 0.165;"/><ellipse cx="214" cy="270" rx="13" ry="9" class="highlight" style="opacity: 0.165;"/><ellipse cx="246" cy="270" rx="13" ry="9" class="highlight" style="opacity: 0.165;"/><ellipse cx="213" cy="298" rx="13" ry="9" class="highlight" style="opacity: 0.165;"/><ellipse cx="247" cy="298" rx="13" ry="9" class="highlight" style="opacity: 0.165;"/><ellipse cx="212" cy="326" rx="13" ry="8" class="highlight" style="opacity: 0.165;"/><ellipse cx="248" cy="326" rx="13" ry="8" class="highlight" style="opacity: 0.165;"/></g><g data-group="obliques"><path d="M 168 232 Q 162 280 175 330 L 195 340 L 198 232 Z" class="muscle" style="fill: rgb(154, 160, 170); stroke: rgb(154, 160, 170); stroke-width: 0.8; opacity: 0.55;"/><path d="M 292 232 Q 298 280 285 330 L 265 340 L 262 232 Z" class="muscle" style="fill: rgb(154, 160, 170); stroke: rgb(154, 160, 170); stroke-width: 0.8; opacity: 0.55;"/><path d="M 175 245 L 195 252" class="sep-fine"/><path d="M 172 265 L 194 274" class="sep-fine"/><path d="M 172 290 L 195 300" class="sep-fine"/><path d="M 175 315 L 195 325" class="sep-fine"/><path d="M 285 245 L 265 252" class="sep-fine"/><path d="M 288 265 L 266 274" class="sep-fine"/><path d="M 288 290 L 265 300" class="sep-fine"/><path d="M 285 315 L 265 325" class="sep-fine"/></g><g data-group="glutes"><path d="M 195 348 Q 215 380 230 388" class="sep"/><path d="M 265 348 Q 245 380 230 388" class="sep"/><path d="M 200 355 Q 218 378 228 385" stroke="rgba(255,255,255,0.1)" stroke-width="2" fill="none" opacity="0.5"/><path d="M 260 355 Q 242 378 232 385" stroke="rgba(255,255,255,0.1)" stroke-width="2" fill="none" opacity="0.5"/><path d="M 175 340 Q 170 380 185 410 L 275 410 Q 290 380 285 340 Z" class="muscle-deep" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/></g><g data-group="quads"><path d="M 185 405 Q 175 470 180 530 Q 190 555 210 553 Q 225 530 226 470 Q 226 425 222 408 Z" class="muscle" style="fill: rgb(255, 45, 120); stroke: rgb(255, 45, 120); stroke-width: 0.8; opacity: 1;"/><path d="M 275 405 Q 285 470 280 530 Q 270 555 250 553 Q 235 530 234 470 Q 234 425 238 408 Z" class="muscle" style="fill: rgb(255, 45, 120); stroke: rgb(255, 45, 120); stroke-width: 0.8; opacity: 1;"/><path d="M 200 415 Q 205 475 200 540" class="sep"/><path d="M 260 415 Q 255 475 260 540" class="sep"/><ellipse cx="202" cy="475" rx="8" ry="40" class="highlight" style="opacity: 0.3;"/><ellipse cx="258" cy="475" rx="8" ry="40" class="highlight" style="opacity: 0.3;"/><path d="M 188 425 Q 182 480 188 535" class="sep"/><path d="M 272 425 Q 278 480 272 535" class="sep"/><ellipse cx="186" cy="475" rx="6" ry="40" class="highlight" style="opacity: 0.3;"/><ellipse cx="274" cy="475" rx="6" ry="40" class="highlight" style="opacity: 0.3;"/><path d="M 215 515 Q 212 540 205 550 L 218 552 Q 222 530 220 515 Z" class="muscle" style="fill: rgb(255, 45, 120); stroke: rgb(255, 45, 120); stroke-width: 0.8; opacity: 1;"/><path d="M 245 515 Q 248 540 255 550 L 242 552 Q 238 530 240 515 Z" class="muscle" style="fill: rgb(255, 45, 120); stroke: rgb(255, 45, 120); stroke-width: 0.8; opacity: 1;"/><ellipse cx="214" cy="535" rx="5" ry="12" class="highlight" style="opacity: 0.3;"/><ellipse cx="246" cy="535" rx="5" ry="12" class="highlight" style="opacity: 0.3;"/><path d="M 218 415 Q 215 480 213 530" class="sep-fine"/><path d="M 242 415 Q 245 480 247 530" class="sep-fine"/></g><g data-group="adductors"><path d="M 218 410 Q 222 450 224 510 Q 226 515 228 510 Q 226 450 222 410 Z" class="muscle" style="fill: rgb(217, 30, 98); stroke: rgb(217, 30, 98); stroke-width: 0.8; opacity: 1;"/><path d="M 242 410 Q 238 450 236 510 Q 234 515 232 510 Q 234 450 238 410 Z" class="muscle" style="fill: rgb(217, 30, 98); stroke: rgb(217, 30, 98); stroke-width: 0.8; opacity: 1;"/><path d="M 222 410 Q 225 460 226 510" class="sep-fine"/><path d="M 238 410 Q 235 460 234 510" class="sep-fine"/></g><g data-group="none"><ellipse cx="200" cy="565" rx="18" ry="14" class="skin"/><ellipse cx="260" cy="565" rx="18" ry="14" class="skin"/><ellipse cx="200" cy="568" rx="10" ry="6" fill="#1a1a1a" opacity="0.5"/><ellipse cx="260" cy="568" rx="10" ry="6" fill="#1a1a1a" opacity="0.5"/></g><g data-group="calves"><path d="M 185 580 Q 180 635 184 695 Q 193 715 205 712 Q 213 670 213 615 Q 210 588 198 580 Z" class="muscle" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 275 580 Q 280 635 276 695 Q 267 715 255 712 Q 247 670 247 615 Q 250 588 262 580 Z" class="muscle" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 195 595 Q 198 640 200 695" class="sep"/><path d="M 265 595 Q 262 640 260 695" class="sep"/><ellipse cx="196" cy="635" rx="5" ry="30" class="highlight" style="opacity: 0.3;"/><ellipse cx="264" cy="635" rx="5" ry="30" class="highlight" style="opacity: 0.3;"/><path d="M 185 600 Q 180 650 185 690" class="sep-fine"/><path d="M 275 600 Q 280 650 275 690" class="sep-fine"/><line x1="207" y1="595" x2="206" y2="700" stroke="#1a1a1a" stroke-width="0.5" opacity="0.6"/><line x1="253" y1="595" x2="254" y2="700" stroke="#1a1a1a" stroke-width="0.5" opacity="0.6"/></g><g data-group="none"><ellipse cx="195" cy="725" rx="14" ry="22" class="skin"/><ellipse cx="265" cy="725" rx="14" ry="22" class="skin"/></g></svg>`,
  back: `<svg class="fx-body" viewBox="0 0 460 760" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="muscleGradB" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#e8b88a"/><stop offset="50%" stop-color="#c98a5a"/><stop offset="100%" stop-color="#8a5a35"/></linearGradient><linearGradient id="muscleDeepB" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#b07248"/><stop offset="100%" stop-color="#704a2a"/></linearGradient></defs><g data-group="none"><ellipse cx="230" cy="55" rx="34" ry="42" class="skin"/><path d="M 198 30 Q 230 18 262 30 Q 268 60 264 85 L 196 85 Q 192 60 198 30 Z" fill="#1a1a1a" opacity="0.7"/></g><g data-group="none"><path d="M 210 92 Q 208 110 205 120 Q 230 128 255 120 Q 252 110 250 92 Z" class="muscle" style="fill: rgb(26, 26, 26); stroke: rgb(51, 51, 51);"/><line x1="230" y1="95" x2="230" y2="122" class="sep"/></g><g data-group="traps"><path d="M 230 118 Q 175 125 145 145 Q 175 155 215 158 Q 230 160 245 158 Q 285 155 315 145 Q 285 125 230 118 Z" class="muscle" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/><path d="M 215 158 Q 175 168 155 190 Q 195 192 230 195 Q 265 192 305 190 Q 285 168 245 158 Z" class="muscle" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/><path d="M 195 192 Q 215 230 230 245 Q 245 230 265 192 Q 230 198 195 192 Z" class="muscle" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/><line x1="230" y1="118" x2="230" y2="245" class="sep"/><path d="M 215 158 Q 230 162 245 158" class="sep"/><path d="M 195 192 Q 230 195 265 192" class="sep"/><path d="M 180 135 Q 210 145 228 152" class="sep-fine"/><path d="M 280 135 Q 250 145 232 152" class="sep-fine"/><path d="M 165 175 Q 195 182 228 188" class="sep-fine"/><path d="M 295 175 Q 265 182 232 188" class="sep-fine"/><path d="M 210 205 Q 220 225 228 240" class="sep-fine"/><path d="M 250 205 Q 240 225 232 240" class="sep-fine"/></g><g data-group="delts"><path d="M 145 145 Q 120 152 110 180 Q 105 205 117 222 Q 138 215 152 195 Q 158 170 152 152 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 1;"/><path d="M 315 145 Q 340 152 350 180 Q 355 205 343 222 Q 322 215 308 195 Q 302 170 308 152 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 1;"/><path d="M 122 175 Q 130 195 130 215" class="sep-fine"/><path d="M 140 165 Q 145 190 145 210" class="sep-fine"/><path d="M 338 175 Q 330 195 330 215" class="sep-fine"/><path d="M 320 165 Q 315 190 315 210" class="sep-fine"/><path d="M 110 180 Q 105 200 110 222 Q 115 220 117 200 Z" class="muscle-deep" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 1;"/><path d="M 350 180 Q 355 200 350 222 Q 345 220 343 200 Z" class="muscle-deep" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 1;"/></g><g data-group="back"><path d="M 155 190 Q 162 215 175 235 L 195 215 Q 178 195 155 190 Z" class="muscle-deep" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 305 190 Q 298 215 285 235 L 265 215 Q 282 195 305 190 Z" class="muscle-deep" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 168 230 Q 175 245 200 248 L 198 230 Q 185 225 168 230 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 292 230 Q 285 245 260 248 L 262 230 Q 275 225 292 230 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/></g><g data-group="back"><path d="M 152 195 Q 145 245 158 290 Q 175 305 215 305 L 230 300 L 245 305 Q 285 305 302 290 Q 315 245 308 195 Q 285 230 245 240 Q 230 244 215 240 Q 175 230 152 195 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 158 215 Q 175 245 200 270" class="sep"/><path d="M 302 215 Q 285 245 260 270" class="sep"/><path d="M 162 240 Q 180 265 205 285" class="sep-fine"/><path d="M 298 240 Q 280 265 255 285" class="sep-fine"/><path d="M 170 215 Q 188 240 210 260" class="sep-fine"/><path d="M 290 215 Q 272 240 250 260" class="sep-fine"/><path d="M 175 260 Q 195 280 215 295" class="sep-fine"/><path d="M 285 260 Q 265 280 245 295" class="sep-fine"/><path d="M 155 270 Q 175 295 215 302" class="shade"/><path d="M 305 270 Q 285 295 245 302" class="shade"/></g><g data-group="back"><path d="M 215 305 L 230 300 L 245 305 L 248 340 Q 230 348 212 340 Z" class="muscle-deep" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/></g><g data-group="back"><path d="M 200 285 Q 195 330 205 365 L 225 365 Q 228 330 222 285 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><path d="M 260 285 Q 265 330 255 365 L 235 365 Q 232 330 238 285 Z" class="muscle" style="fill: rgb(29, 172, 214); stroke: rgb(29, 172, 214); stroke-width: 0.8; opacity: 1;"/><line x1="230" y1="285" x2="230" y2="365" class="sep"/><path d="M 213 295 Q 213 335 217 360" class="sep-fine"/><path d="M 247 295 Q 247 335 243 360" class="sep-fine"/><ellipse cx="215" cy="325" rx="5" ry="25" class="highlight" style="opacity: 0.3;"/><ellipse cx="245" cy="325" rx="5" ry="25" class="highlight" style="opacity: 0.3;"/></g><g data-group="triceps"><path d="M 122 215 Q 115 250 115 290 Q 122 305 132 302 Q 135 280 135 250 Q 132 225 128 218 Z" class="muscle" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/><path d="M 338 215 Q 345 250 345 290 Q 338 305 328 302 Q 325 280 325 250 Q 328 225 332 218 Z" class="muscle" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/><path d="M 110 220 Q 100 250 102 290 Q 110 302 118 298 Q 122 275 122 245 Q 118 225 110 220 Z" class="muscle" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/><path d="M 350 220 Q 360 250 358 290 Q 350 302 342 298 Q 338 275 338 245 Q 342 225 350 220 Z" class="muscle" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/><path d="M 122 290 Q 120 308 130 312 L 132 295 Z" class="muscle-deep" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/><path d="M 338 290 Q 340 308 330 312 L 328 295 Z" class="muscle-deep" style="fill: rgb(51, 153, 204); stroke: rgb(51, 153, 204); stroke-width: 0.8; opacity: 1;"/><path d="M 122 230 Q 125 270 122 300" class="sep"/><path d="M 135 240 Q 138 275 135 305" class="sep"/><path d="M 338 230 Q 335 270 338 300" class="sep"/><path d="M 325 240 Q 322 275 325 305" class="sep"/><ellipse cx="112" cy="260" rx="5" ry="25" class="highlight" style="opacity: 0.3;"/><ellipse cx="348" cy="260" rx="5" ry="25" class="highlight" style="opacity: 0.3;"/><ellipse cx="128" cy="265" rx="4" ry="22" class="highlight" style="opacity: 0.3;"/><ellipse cx="332" cy="265" rx="4" ry="22" class="highlight" style="opacity: 0.3;"/></g><g data-group="forearms"><path d="M 102 295 Q 95 330 95 365 Q 105 375 115 370 Q 122 340 122 305 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/><path d="M 358 295 Q 365 330 365 365 Q 355 375 345 370 Q 338 340 338 305 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/><path d="M 95 365 Q 95 395 110 405 L 122 405 Q 125 380 115 365 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/><path d="M 365 365 Q 365 395 350 405 L 338 405 Q 335 380 345 365 Z" class="muscle" style="fill: rgb(127, 212, 236); stroke: rgb(127, 212, 236); stroke-width: 0.8; opacity: 0.55;"/><path d="M 100 310 Q 105 345 108 380" class="sep"/><path d="M 360 310 Q 355 345 352 380" class="sep"/><path d="M 115 305 Q 118 340 118 375" class="sep-fine"/><path d="M 345 305 Q 342 340 342 375" class="sep-fine"/></g><g data-group="none"><ellipse cx="115" cy="418" rx="14" ry="20" class="skin"/><ellipse cx="345" cy="418" rx="14" ry="20" class="skin"/><circle cx="108" cy="420" r="1.5" fill="#1a1a1a"/><circle cx="115" cy="418" r="1.5" fill="#1a1a1a"/><circle cx="122" cy="420" r="1.5" fill="#1a1a1a"/><circle cx="352" cy="420" r="1.5" fill="#1a1a1a"/><circle cx="345" cy="418" r="1.5" fill="#1a1a1a"/><circle cx="338" cy="420" r="1.5" fill="#1a1a1a"/></g><g data-group="glutes"><path d="M 175 340 Q 165 370 175 390 L 195 380 Q 188 360 188 340 Z" class="muscle" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 285 340 Q 295 370 285 390 L 265 380 Q 272 360 272 340 Z" class="muscle" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/></g><g data-group="glutes"><path d="M 185 350 Q 170 395 188 440 Q 215 458 230 450 Q 230 395 222 350 Z" class="muscle" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 275 350 Q 290 395 272 440 Q 245 458 230 450 Q 230 395 238 350 Z" class="muscle" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><line x1="230" y1="355" x2="230" y2="455" class="sep"/><path d="M 192 380 Q 205 415 225 435" class="sep-fine"/><path d="M 268 380 Q 255 415 235 435" class="sep-fine"/><ellipse cx="208" cy="400" rx="14" ry="28" class="highlight" style="opacity: 0.3;"/><ellipse cx="252" cy="400" rx="14" ry="28" class="highlight" style="opacity: 0.3;"/><path d="M 188 445 Q 210 455 228 450" class="sep"/><path d="M 272 445 Q 250 455 232 450" class="sep"/></g><g data-group="hams"><path d="M 188 440 Q 178 495 180 545 Q 195 560 212 555 Q 220 510 222 455 Z" class="muscle" style="fill: rgb(255, 45, 120); stroke: rgb(255, 45, 120); stroke-width: 0.8; opacity: 1;"/><path d="M 272 440 Q 282 495 280 545 Q 265 560 248 555 Q 240 510 238 455 Z" class="muscle" style="fill: rgb(255, 45, 120); stroke: rgb(255, 45, 120); stroke-width: 0.8; opacity: 1;"/><path d="M 192 455 Q 190 510 195 555" class="sep"/><path d="M 268 455 Q 270 510 265 555" class="sep"/><ellipse cx="192" cy="500" rx="5" ry="35" class="highlight" style="opacity: 0.3;"/><ellipse cx="268" cy="500" rx="5" ry="35" class="highlight" style="opacity: 0.3;"/><path d="M 210 455 Q 208 510 210 555" class="sep"/><path d="M 250 455 Q 252 510 250 555" class="sep"/><ellipse cx="218" cy="500" rx="5" ry="35" class="highlight" style="opacity: 0.3;"/><ellipse cx="242" cy="500" rx="5" ry="35" class="highlight" style="opacity: 0.3;"/><path d="M 200 460 Q 198 510 200 550" class="sep-fine"/><path d="M 260 460 Q 262 510 260 550" class="sep-fine"/><path d="M 222 455 Q 225 500 224 545" class="sep-fine"/><path d="M 238 455 Q 235 500 236 545" class="sep-fine"/></g><g data-group="none"><ellipse cx="200" cy="565" rx="18" ry="13" class="skin"/><ellipse cx="260" cy="565" rx="18" ry="13" class="skin"/><path d="M 188 565 Q 200 568 212 565" class="sep-fine"/><path d="M 248 565 Q 260 568 272 565" class="sep-fine"/></g><g data-group="calves"><path d="M 182 578 Q 175 615 182 660 Q 195 675 200 670 Q 202 625 202 585 Q 196 578 188 578 Z" class="muscle" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 278 578 Q 285 615 278 660 Q 265 675 260 670 Q 258 625 258 585 Q 264 578 272 578 Z" class="muscle" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 200 580 Q 208 620 212 665 Q 220 670 218 660 Q 216 620 214 585 Q 208 580 200 580 Z" class="muscle" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 260 580 Q 252 620 248 665 Q 240 670 242 660 Q 244 620 246 585 Q 252 580 260 580 Z" class="muscle" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 200 585 Q 202 625 202 670" class="sep"/><path d="M 260 585 Q 258 625 258 670" class="sep"/><ellipse cx="192" cy="615" rx="6" ry="28" class="highlight" style="opacity: 0.3;"/><ellipse cx="268" cy="615" rx="6" ry="28" class="highlight" style="opacity: 0.3;"/><ellipse cx="210" cy="615" rx="5" ry="28" class="highlight" style="opacity: 0.3;"/><ellipse cx="250" cy="615" rx="5" ry="28" class="highlight" style="opacity: 0.3;"/><path d="M 182 660 Q 180 690 188 705 L 200 700 Q 198 680 195 660 Z" class="muscle-deep" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 278 660 Q 280 690 272 705 L 260 700 Q 262 680 265 660 Z" class="muscle-deep" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 200 670 Q 200 695 210 705 L 218 700 Q 215 685 212 670 Z" class="muscle-deep" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 260 670 Q 260 695 250 705 L 242 700 Q 245 685 248 670 Z" class="muscle-deep" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 198 705 Q 200 720 204 730 L 212 730 Q 215 720 212 705 Z" class="muscle-deep" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/><path d="M 262 705 Q 260 720 256 730 L 248 730 Q 245 720 248 705 Z" class="muscle-deep" style="fill: rgb(255, 138, 179); stroke: rgb(255, 138, 179); stroke-width: 0.8; opacity: 1;"/></g><g data-group="none"><ellipse cx="208" cy="735" rx="12" ry="15" class="skin"/><ellipse cx="252" cy="735" rx="12" ry="15" class="skin"/></g></svg>`
};

window.forgeData = { PROGRAM, RETIRED, NOTES, SUPPS, RULES, VIDEOS, NUTRITION, GLOSSARY, BODY };
})();
