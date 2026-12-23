/**
 * The kettlebell and meal prep plan itself: static content, no logic. Edit this file to change
 * the programme, the menu or the recipes. Tuple order matters where a list is ticked off:
 * shopping items and cook-up steps are logged by position, so replace an item with `null`
 * rather than deleting it if you want earlier weeks' ticks to keep lining up.
 */
export type SessionId = "A" | "B" | "C" | "D" | "E";

export interface Session {
  n: string; // name
  f: string; // focus
  ex: readonly string[]; // keys into EXERCISES
  amrap?: readonly string[]; // one round, for "as many rounds as possible" sessions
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

export const SLOTS = ["Morning", "Late morning", "Afternoon", "Evening"] as const;

/** Sessions for each weekday, Monday first. Sunday is steps only. */
export const WEEK_PLAN: readonly (readonly SessionId[])[] = [
  ["A", "B", "C", "D"],
  ["A", "E", "C", "D"],
  ["A", "B", "C", "D"],
  ["A", "E", "C", "D"],
  ["A", "B", "C", "D"],
  ["A", "E", "B", "D"],
  [],
];

export const MEALS = [
  { id: "l", name: "Lunch", kj: 2340, protein: 48 },
  { id: "d", name: "Dinner", kj: 2260, protein: 44 },
] as const;

export const SESSIONS: Record<SessionId, Session> = {
  A: { n: "Swings", f: "Fat loss, glutes, hamstrings", ex: ["swing"] },
  B: {
    n: "Legs",
    f: "Quads, glutes, conditioning",
    ex: ["squat", "lunge", "swing"],
    amrap: ["6 goblet squats", "4 reverse lunges each leg", "10 two-hand swings"],
  },
  C: {
    n: "Upper body",
    f: "Back, chest, shoulders, arms",
    ex: ["row", "press", "pushup"],
    amrap: ["6 one-arm rows each side", "6 floor presses each side", "8 push-ups"],
  },
  D: { n: "Core and grip", f: "Core, grip, posture", ex: ["carry", "halo", "bug"] },
  E: { n: "Full body", f: "Fat loss, whole body", ex: ["swing", "thruster"] },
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
  pushup: [
    "Push-up",
    [
      "Hands just wider than your shoulders, legs straight behind you.",
      "Brace your stomach and glutes so you make one line from head to heels.",
      "Lower until your chest is a few centimetres from the floor, elbows about 45° from your body.",
      "Push back to straight arms.",
    ],
    "One straight line the whole way.",
    "Hips sagging, elbows flared wide or half reps.",
    "Easier: hands on a kitchen bench. Harder: feet raised.",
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
};

export const PROGRESSION: readonly ProgressionStep[] = [
  [1, 2, "12 swings a minute", "Follow the plan as written. Learn the form and fit in all four sessions."],
  [3, 4, "15 swings a minute", "Try to beat your round count in Legs and Upper body."],
  [
    5,
    6,
    "Swings go to 6 minutes",
    "Or switch to one-arm swings, 8 each side. Add a fifth session on two days.",
  ],
  [
    7,
    8,
    "20 swings a minute",
    "Or 10 one-arm swings each side. If that is easy, a 24 kg bell for swings is the next buy.",
  ],
  [9, 9, "One easier week", "Back to 12 swings a minute, then carry on."],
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
