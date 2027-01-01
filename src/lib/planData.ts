/**
 * The kettlebell and meal prep plan itself: static content, no logic. Edit this file to change
 * the programme, the menu or the recipes. Tuple order matters where a list is ticked off:
 * shopping items and cook-up steps are logged by position, so replace an item with `null`
 * rather than deleting it if you want earlier weeks' ticks to keep lining up.
 */
export type ShapeId = "A" | "B" | "C" | "D" | "E";

/** Give a session a new id if its reps change, so best rounds stay comparable. */
export type HomeSessionId = "kbSwing" | "kbLegs" | "kbPush" | "kbFlow" | "kbCore" | "kbLong";
export type AwaySessionId = "bwSwing" | "bwLegs" | "bwPush" | "bwFlow" | "bwCore" | "bwLong";
export type SessionId = HomeSessionId | AwaySessionId;

export interface Session {
  n: string; // name
  f: string; // focus
  shape: ShapeId; // shape and colour on screen
  ex: readonly string[]; // keys into EXERCISES
  amrap: readonly string[]; // one round
  minutes: number; // length of the clock
  note?: string; // how to run the round, if the list doesn't say it all
}

/** Name, steps, focus cue, common mistake, and optionally how to scale it. */
export type Exercise = readonly [
  name: string,
  steps: readonly string[],
  focus: string,
  avoid: string,
  scale?: string,
];

export type ProgressionStep = readonly [from: number, to: number, title: string, detail: string];

/** Each kettlebell session and its match for when there's no kettlebell around. */
export const AWAY_VERSION: Record<HomeSessionId, AwaySessionId> = {
  kbSwing: "bwSwing",
  kbLegs: "bwLegs",
  kbPush: "bwPush",
  kbFlow: "bwFlow",
  kbCore: "bwCore",
  kbLong: "bwLong",
};

export const MEALS = [
  { id: "l", name: "Lunch", kj: 2340, protein: 48 },
  { id: "d", name: "Dinner", kj: 2260, protein: 44 },
] as const;

export const SESSIONS: Record<SessionId, Session> = {
  kbSwing: {
    n: "Swing cycle",
    f: "Fat loss, whole body",
    shape: "A",
    minutes: 10,
    ex: ["swing", "squat", "climber"],
    amrap: ["12 two-hand swings", "8 goblet squats", "10 mountain climbers each side"],
  },
  kbLegs: {
    n: "Leg cycle",
    f: "Quads, glutes, hamstrings",
    shape: "B",
    minutes: 10,
    ex: ["deadlift", "squat", "lunge"],
    amrap: ["10 deadlifts", "8 goblet squats", "6 reverse lunges each leg"],
  },
  kbPush: {
    n: "Push and pull",
    f: "Back, chest, shoulders, arms",
    shape: "C",
    minutes: 10,
    ex: ["row", "pushpress", "press"],
    amrap: ["8 one-arm rows each side", "5 push presses each side", "6 floor presses each side"],
  },
  kbFlow: {
    n: "One-arm flow",
    f: "Whole body, grip, balance",
    shape: "E",
    minutes: 10,
    ex: ["clean", "pushpress", "racklunge"],
    amrap: ["5 cleans each side", "5 push presses each side", "5 racked reverse lunges each side"],
    note: "All three on one side without putting the bell down, then switch. Both sides make a round.",
  },
  kbCore: {
    n: "Core and carry",
    f: "Core, grip, posture",
    shape: "D",
    minutes: 10,
    ex: ["carry", "halo", "bug", "climber"],
    amrap: ["20 marching steps each hand", "5 halos each way", "6 dead bugs each side", "10 mountain climbers each side"],
  },
  kbLong: {
    n: "The long one",
    f: "Whole body, endurance",
    shape: "A",
    minutes: 20,
    ex: ["swing", "squat", "row", "pushpress", "bug"],
    amrap: ["10 two-hand swings", "10 goblet squats", "5 one-arm rows each side", "5 push presses each side", "5 dead bugs each side"],
  },
  bwSwing: {
    n: "Burpee cycle",
    f: "Fat loss, whole body",
    shape: "A",
    minutes: 10,
    ex: ["burpee", "airsquat", "climber"],
    amrap: ["5 step-back burpees", "10 squats", "10 mountain climbers each side"],
  },
  bwLegs: {
    n: "Leg cycle",
    f: "Quads, glutes, hamstrings",
    shape: "B",
    minutes: 10,
    ex: ["bridge", "airsquat", "airlunge"],
    amrap: ["12 glute bridges", "12 squats", "8 reverse lunges each leg"],
  },
  bwPush: {
    n: "Back and shoulders",
    f: "Upper back, shoulders, core",
    shape: "C",
    minutes: 10,
    ex: ["superman", "taps", "plank"],
    amrap: ["10 superman pulls", "8 plank shoulder taps each side", "20-second plank"],
  },
  bwFlow: {
    n: "Floor flow",
    f: "Whole body, balance",
    shape: "E",
    minutes: 10,
    ex: ["burpee", "airlunge", "bridge"],
    amrap: ["4 step-back burpees", "6 reverse lunges each leg", "10 glute bridges"],
    note: "Move from one to the next without stopping.",
  },
  bwCore: {
    n: "Core cycle",
    f: "Core, glutes, posture",
    shape: "D",
    minutes: 10,
    ex: ["plank", "bug", "bridge", "climber"],
    amrap: ["20-second plank", "6 dead bugs each side", "10 glute bridges", "10 mountain climbers each side"],
  },
  bwLong: {
    n: "The long one",
    f: "Whole body, endurance",
    shape: "A",
    minutes: 20,
    ex: ["burpee", "airsquat", "superman", "bridge", "bug"],
    amrap: ["5 step-back burpees", "10 squats", "10 superman pulls", "10 glute bridges", "5 dead bugs each side"],
  },
};

export const EXERCISES: Record<string, Exercise> = {
  hinge: [
    "Hip hinge (warm-up)",
    [
      "Stand with feet hip-width apart, knees soft, hands on hips.",
      "Push your hips straight back, as if closing a car door behind you. Shins stay almost vertical.",
      "Stop when your hamstrings stretch, with your torso at about 45°.",
      "Squeeze your glutes to drive your hips forward and stand tall.",
    ],
    "Flat back from head to tailbone. The movement comes from your hips, not your knees.",
    "Squatting down instead of pushing back.",
  ],
  halo: [
    "Halo",
    [
      "Hold the bell upside down by the sides of the handle, at chest height.",
      "Circle it around your head at neck level: past one ear, behind, past the other ear, back to the front.",
      "Do 5 circles one way, then 5 the other.",
    ],
    "Brace your stomach and squeeze your glutes. Keep the bell close.",
    "Letting your ribs flare and your back arch.",
  ],
  swing: [
    "Two-hand swing",
    [
      "Stand with feet a bit wider than your shoulders, bell on the floor about 30 cm in front.",
      "Hinge and grab the handle with both hands, tilting the bell towards you. Back flat.",
      "Hike it back high between your legs, wrists close to your inner thighs.",
      "Snap your hips forward and squeeze your glutes. The bell floats to chest height; your arms only guide it.",
      "Wait until the bell nearly reaches your hips on the way down, then hinge and let it travel back.",
      "To finish, let the last swing go back, then guide the bell to the floor in front of you.",
    ],
    "Stand fully upright at the top, stomach tight, with a sharp breath out.",
    "Squatting, lifting with your arms, swinging above chest height or rounding your back.",
    "Easier: fewer reps a minute. Harder, from week 5: one-arm swings, 8 each side, shoulders square to the front.",
  ],
  squat: [
    "Goblet squat",
    [
      "Hold the bell upside down against your chest, elbows pointing down.",
      "Stand with feet shoulder-width apart, toes turned out slightly.",
      "Sit between your heels, knees out over your toes, until your hips reach knee height or lower.",
      "Pause, then drive through your whole foot to stand.",
    ],
    "Chest up, heels down, knees in line with your toes.",
    "Knees caving in, heels lifting or the bell drifting forward.",
    "Easier: squat to a chair. Harder: lower for 3 seconds.",
  ],
  lunge: [
    "Goblet reverse lunge",
    [
      "Hold the bell at your chest, feet hip-width apart.",
      "Take a big step back and lower until your back knee nearly touches the floor.",
      "Push through your front heel to stand.",
      "Finish one leg, then switch.",
    ],
    "Torso upright, front knee over the middle of your foot.",
    "Too short a step, or dropping hard onto the back knee.",
    "Easier: no weight, one hand on a wall. Harder: pause for 1 second at the bottom.",
  ],
  row: [
    "One-arm row",
    [
      "Split stance, left foot forward, left forearm resting on your thigh or a bench.",
      "Hinge until your back is nearly parallel to the floor. Bell in your right hand, arm straight.",
      "Pull the bell towards your hip, leading with your elbow, until it passes your torso.",
      "Squeeze your shoulder blade back, then lower slowly.",
      "Finish the side, then switch hands and stance.",
    ],
    "Pull to the hip and keep your shoulders level.",
    "Jerking the bell, twisting or shrugging towards your ear.",
  ],
  press: [
    "One-arm floor press",
    [
      "Lie on your back, knees bent. Bell in your right hand, resting on the back of your forearm, upper arm on the floor about 45° from your body.",
      "Press straight up until your arm is locked out over your shoulder.",
      "Lower slowly until your upper arm touches the floor, pause, then press again.",
      "To switch sides, bring the bell to your chest and use both hands.",
    ],
    "Straight wrist, knuckles to the ceiling.",
    "Bending your wrist back or bouncing your elbow off the floor.",
    "Easier: press with both hands on the sides of the handle. Harder: lower for 3 seconds.",
  ],
  carry: [
    "Suitcase carry or march",
    [
      "Hinge to pick the bell up beside your foot and hold it like a suitcase.",
      "Stand tall with your shoulders level.",
      "Walk slowly for 30 seconds, or march on the spot lifting each knee to hip height.",
      "Hinge to put it down, then switch hands.",
    ],
    "Your core works to stop you leaning. Grip hard.",
    "Leaning sideways or letting the loaded shoulder drop.",
  ],
  bug: [
    "Dead bug",
    [
      "Lie on your back, arms to the ceiling, hips and knees at 90°.",
      "Press your lower back flat into the floor and keep it there.",
      "Slowly lower your right arm overhead and straighten your left leg, both stopping just above the floor.",
      "Return and repeat on the other side. That is one rep each side.",
    ],
    "Move slowly and breathe out as you extend.",
    "Your lower back lifting, which means you went too far.",
    "Easier: move only your legs.",
  ],
  thruster: [
    "Goblet squat to press",
    [
      "Do a goblet squat with the bell at your chest.",
      "As you stand, use the momentum to press the bell overhead with both hands.",
      "Lower it to your chest and go into the next squat.",
    ],
    "Smooth rhythm, stomach braced at the top.",
    "Pressing before your legs have straightened.",
    "Easier: leave out the press.",
  ],
  deadlift: [
    "Kettlebell deadlift",
    [
      "Stand with the bell between your feet, in line with your ankles.",
      "Push your hips back, bend your knees a little and take the handle in both hands.",
      "Brace, then push the floor away until you stand tall.",
      "Push your hips back again to lower it to the same spot.",
    ],
    "Flat back, arms straight, bell close to your legs.",
    "Rounding your back to reach the handle.",
    "Easier: stand the bell on a step. Harder: lower for 3 seconds.",
  ],
  clean: [
    "One-arm clean",
    [
      "Start as for a swing, one hand on the handle, bell between your legs.",
      "Snap your hips forward and keep your elbow close, so the bell rises up your body.",
      "Slide your hand through the handle as it comes up, letting the bell roll around your wrist.",
      "Finish with the bell resting on your forearm, fist under your chin, elbow tucked in.",
      "Tip it forward and let it swing back between your legs for the next one.",
    ],
    "Your hips lift the bell. Zip it up your body as if closing a jacket.",
    "Swinging it out wide, so it flips over and bangs your forearm.",
    "Easier: lift it to your chest with both hands. Practise slow singles before you do these on a clock.",
  ],
  pushpress: [
    "One-arm push press",
    [
      "Hold the bell at your shoulder, resting on your forearm, elbow tucked in.",
      "Dip your knees a few centimetres, chest up.",
      "Drive up through your legs and use that push to send the bell overhead.",
      "Lock your arm out with your biceps by your ear, then lower under control.",
    ],
    "Legs start it, arm finishes it. Squeeze your glutes at the top.",
    "Leaning back to get the bell up.",
    "Easier: press with both hands on the bell. Stop the set if your shoulder pinches.",
  ],
  racklunge: [
    "Racked reverse lunge",
    [
      "Hold the bell at your shoulder on one side, elbow tucked in.",
      "Step back with the leg on the same side as the bell and lower until that knee nearly touches the floor.",
      "Push through your front heel to stand.",
    ],
    "Ribs down and shoulders level, as if holding a bell on both sides.",
    "Leaning towards or away from the bell.",
    "Easier: hold the bell at your chest in both hands.",
  ],
  airsquat: [
    "Squat, no weight",
    [
      "Stand with feet shoulder-width apart, toes turned out slightly, arms out in front.",
      "Sit between your heels until your hips reach knee height or lower.",
      "Drive through your whole foot to stand.",
    ],
    "Chest up, heels down, knees in line with your toes.",
    "Knees caving in or heels lifting.",
    "Easier: squat to a chair or bench. Harder: lower for 3 seconds, or pause at the bottom.",
  ],
  airlunge: [
    "Reverse lunge, no weight",
    [
      "Stand tall with feet hip-width apart, hands on hips.",
      "Take a big step back and lower until your back knee nearly touches the floor.",
      "Push through your front heel to stand.",
      "Finish one leg, then switch.",
    ],
    "Torso upright, front knee over the middle of your foot.",
    "Too short a step, or dropping hard onto the back knee.",
    "Easier: one hand on a wall. Harder: hold a loaded backpack to your chest.",
  ],
  bridge: [
    "Glute bridge",
    [
      "Lie on your back, knees bent, feet flat and close to your hips.",
      "Press through your heels and squeeze your glutes to lift your hips.",
      "Stop when knees, hips and shoulders make a straight line. Hold for 1 second.",
      "Lower slowly.",
    ],
    "Ribs down, all the work in your glutes.",
    "Arching your lower back to get higher.",
    "Harder: one leg at a time, switching halfway.",
  ],
  climber: [
    "Mountain climber",
    [
      "Start on your hands and toes, arms straight, hands under your shoulders.",
      "Drive one knee towards your chest, then switch legs.",
      "Keep a steady rhythm you can hold for the whole interval.",
    ],
    "Hips level with your shoulders, stomach tight.",
    "Hips bouncing up or hands creeping forward.",
    "Easier: hands on a bench or bed, stepping rather than running.",
  ],
  plank: [
    "Plank",
    [
      "Forearms on the floor, elbows under your shoulders.",
      "Step your feet back and lift into one straight line from head to heels.",
      "Squeeze your glutes, brace your stomach and keep breathing.",
    ],
    "Pull your elbows towards your toes to feel it in your stomach.",
    "Hips sagging or piking up. Stop and reset if your lower back takes over.",
    "Easier: knees on the floor.",
  ],
  superman: [
    "Superman pull",
    [
      "Lie face down, arms stretched out overhead.",
      "Lift your chest and arms slightly off the floor.",
      "Pull your elbows down to your ribs, squeezing your shoulder blades together.",
      "Reach back out and lower. That is one rep.",
    ],
    "Lead with your elbows, as if doing a pull-up. Eyes on the floor.",
    "Cranking your head back or lifting as high as you can.",
    "Harder: hold the squeeze for 2 seconds.",
  ],
  taps: [
    "Plank shoulder tap",
    [
      "Start on your hands and toes, arms straight, feet a bit wider than your hips.",
      "Lift one hand to tap the opposite shoulder, then put it back.",
      "Switch sides, moving slowly.",
    ],
    "Keep your hips still, as if balancing a glass of water on your back.",
    "Rocking from side to side.",
    "Easier: hands on a bench or bed.",
  ],
  burpee: [
    "Step-back burpee",
    [
      "From standing, squat down and put your hands on the floor.",
      "Step one foot back, then the other, until your body is in one straight line.",
      "Step both feet back in, one at a time.",
      "Stand up tall and reach overhead.",
    ],
    "Stay smooth rather than fast. No jumping, so it is quiet enough for a hotel room.",
    "Letting your hips sag when you step back.",
    "Easier: hands on a bench or bed. Harder: finish with a small jump.",
  ],
};

export const PROGRESSION: readonly ProgressionStep[] = [
  [1, 2, "Find your pace", "Move steadily and learn the clean and push press. The round count doesn't matter yet."],
  [3, 4, "Set your scores", "Log your rounds every time and try to beat them by one."],
  [5, 6, "Fewer breaks", "Hold the same pace from the first round to the last. Add the 20-minute one as an extra."],
  [7, 8, "Go for your best", "Chase a best score in each cycle. If that is easy, a 24 kg bell for swings is the next buy."],
  [9, 9, "One easier week", "Aim for about two thirds of your best rounds, then carry on."],
];

export const MENUS: readonly (readonly [lunch: string, dinner: string])[] = [
  ["Peri-peri chicken rice bowl", "Chipotle chicken and black bean chilli"],
  ["Gochujang chicken bowl", "Spicy chicken arrabbiata, wholemeal pasta"],
  ["Cajun chicken, rice and corn", "Chicken and chickpea madras"],
  ["Chilli-lime chicken burrito bowl", "Spicy beef and lentil chilli"],
];

export const SNACKS: readonly (readonly [name: string, kj: number, protein: number])[] = [
  ["Jerky, 30 g", 420, 14],
  ["Dill pickles", 40, 0],
  ["Pickled jalapeños", 40, 0],
  ["Chilli tuna, 95 g", 460, 18],
  ["Protein yoghurt", 500, 15],
  ["Edamame, 100 g", 500, 11],
  ["2 boiled eggs, hot sauce", 630, 13],
  ["Rice cakes, cottage cheese", 500, 7],
  ["Popcorn, 20 g", 310, 2],
  ["Veg sticks and salsa", 170, 1],
];

export const SHOPPING: readonly (readonly [aisle: string, items: readonly (string | null)[]])[] = [
  ["Meat", ["900 g chicken breast", "750 g chicken breast mince"]],
  [
    "Fruit and veg",
    [
      "3 capsicums",
      "1 head broccoli",
      "1 cauliflower (you use half)",
      "1 red onion, 1 brown onion",
      "2 carrots",
      "850 g sweet potato",
      "1 lemon, 1 lime, 1 garlic bulb",
      "2 fresh chillies or jalapeños",
      "Berries or bananas for snacking",
      "Cucumbers and carrots for snacking",
    ],
  ],
  [
    "Dairy and eggs",
    ["250 g light Greek yoghurt (sauce)", "5–7 protein yoghurts", "Cottage cheese", "6 eggs for boiling"],
  ],
  [
    "Pantry",
    [
      "300 g basmati or brown rice",
      "400 g can black beans",
      "400 g can lentils",
      "2 × 400 g cans diced tomatoes",
      "Tomato paste, chicken stock cubes",
      null,
      "Olive oil",
      "Peri-peri seasoning, cumin, smoked paprika",
      "Chipotle powder, oregano, chilli flakes",
      "Hot sauce or sriracha",
    ],
  ],
  [
    "Snacks",
    [
      "Dill pickles, pickled jalapeños",
      "Low-sugar jerky",
      "Chilli tuna tins",
      "Frozen edamame",
      "Popcorn kernels, salsa, rice cakes",
    ],
  ],
];

export const COOK_STEPS: readonly (readonly [clock: string, step: string])[] = [
  [
    "0:00",
    "Oven to 200 °C fan. Line both trays. Rinse the rice, chop all the veg, then cut and season the chicken.",
  ],
  ["0:20", "Tray A in: sweet potato and cauliflower. Put the rice on."],
  ["0:25", "Start the chilli: brown the mince, then add the veg and spices."],
  ["0:35", "Rice off the heat, lid on. Tomatoes and beans into the chilli, then simmer."],
  ["0:40", "Tray B in: chicken, capsicum, onion, broccoli. Turn the tray A veg."],
  ["0:55", "Tray A out."],
  ["1:00", "Tray B out once the chicken is 75 °C in the thickest piece. Mix the yoghurt sauce."],
  ["1:05", "Season the chilli and turn it off."],
  [
    "1:10",
    "Cool in shallow containers, portion into 10, and get it all in the fridge or freezer within about an hour of cooking.",
  ],
];

export const RECIPES: readonly (readonly [
  name: string,
  summary: string,
  ingredients: readonly string[],
  method: readonly string[],
])[] = [
  [
    "Peri-peri chicken rice bowls",
    "Lunch, makes 5. About 2,340 kJ and 48 g protein each.",
    [
      "900 g chicken breast",
      "300 g basmati rice",
      "2 capsicums, 1 red onion, 1 head broccoli, ½ cauliflower",
      "1 tbsp olive oil",
      "2 tbsp peri-peri seasoning",
      "1 lemon, 2 garlic cloves, salt",
      "250 g light Greek yoghurt, dash of hot sauce",
    ],
    [
      "Rice: rinse until the water runs mostly clear. Add 450 ml water and ½ tsp salt, boil, stir once, then lid on at the lowest heat for 12 minutes. Rest 10 minutes off the heat, then fluff. Brown rice needs 600 ml and 25–30 minutes.",
      "Veg: cut capsicum into 3 cm pieces, onion into 8 wedges, broccoli and cauliflower into florets.",
      "Chicken: cut into 3 cm chunks. Toss with the seasoning, 2 tsp oil, juice of ½ lemon, 1 crushed garlic clove and ½ tsp salt. Leave for 10 minutes.",
      "Roast on tray B: chicken in a single layer with the capsicum, onion and broccoli, plus 1 tsp oil. 200 °C fan for 18–22 minutes, until white all the way through and 75 °C in the thickest piece. The cauliflower goes on tray A.",
      "Sauce: mix the yoghurt, the other ½ lemon, 1 grated garlic clove, salt and hot sauce. Split into 5 small pots.",
      "Portion: about 150 g cooked rice in each container, then chicken and veg on top. Keep the sauce separate.",
    ],
  ],
  [
    "Chipotle chicken and black bean chilli",
    "Dinner, makes 5. About 2,260 kJ and 44 g protein each.",
    [
      "750 g chicken breast mince",
      "400 g can black beans, 400 g can lentils",
      "2 × 400 g cans diced tomatoes, 1 tbsp tomato paste",
      "1 brown onion, 2 carrots, 1 capsicum, 3 garlic cloves, 1–2 fresh chillies",
      "2 tsp cumin, 3 tsp smoked paprika, 1–2 tsp chipotle powder, 1 tsp oregano",
      "1 chicken stock cube, 1 lime, salt",
      "850 g sweet potato, 1 tbsp olive oil",
    ],
    [
      "Prep: dice the onion, carrots and capsicum to 1 cm. Crush the garlic, chop the chillies. Drain and rinse the beans and lentils. Peel and cube the sweet potato to 2 cm.",
      "Tray A: toss the sweet potato and cauliflower with 2 tsp oil, ½ tsp salt and 1 tsp paprika. 200 °C fan for 30–35 minutes, turning halfway.",
      "Brown the mince in 1 tsp oil over medium-high heat. Leave it 2 minutes, then break it up. Cook 6–8 minutes, until no pink is left and most of the water has gone.",
      "Add the onion, carrot, capsicum and a pinch of salt for 5 minutes on medium. Add the garlic and chilli for 1 more.",
      "Stir in the cumin, 2 tsp paprika, chipotle and oregano for 1 minute, then the tomato paste for another.",
      "Add the tomatoes, beans, lentils, stock cube and 250 ml water. Boil, then simmer uncovered for 25–30 minutes, stirring every 5, until a spoon leaves a clear trail.",
      "Season with salt, chilli flakes and the juice of ½ lime.",
      "Portion into 5 containers with the sweet potato beside it.",
    ],
  ],
];
