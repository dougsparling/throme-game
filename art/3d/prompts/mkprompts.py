import json
HEAD = ("character turnaround sheet for a 3D modeller: the same {n} shown twice side by side at the same scale, "
        "on the left from the front, on the right in profile from {p} left side facing left. ")
TAIL = (" Both views in a wide A-pose for rigging: arms straight and held out from the body at forty-five degrees, "
        "hands well clear of the body, legs apart, whole figures from head to {feet}, orthographic, even flat studio lighting, "
        "plain white background, clay-like game asset render")
D = {
 "jasper": "A pale slim young man with long straight brown hair to his shoulders and bright blue eyes, in a teal cloth tunic that falls to mid-thigh, with clearly visible details in darker colours: a wide dark brown leather belt at the waist, dark brown leather gloves, a dark teal collar and hem trim. Close-fitting brown leather trousers and dark boots, empty-handed.",
 "michael": "A fit man with short dark hair and a burn scar across one cheek, in a close-fitting grey military battle suit with clearly visible details in darker grey: padded shoulder plates, a dark webbing belt with pouches, knee pads, and dark gloves. Dark combat boots, empty-handed.",
 "judas": "A skinny man with long wavy red hair to his shoulders and light brown skin, in a grey urban camouflage suit under a short olive-green flak jacket, with clearly visible details: dark brown leather gloves, a dark belt, flap pockets on the jacket. Dark boots, empty-handed.",
 "malloc": "A man with unnaturally chalk-white skin, black eyes, a short black beard and shoulder-length wavy black hair standing on end, in a dark purple-grey leather jacket that reaches his hips, with clearly visible details: a silver zip, a black belt with a steel buckle, black cuffs. Black leather trousers and heavy black boots, empty-handed.",
 "burke": "A short skinny balding man with blue eyes and round spectacles, in a pale sky-blue lab coat buttoned to the collar that hangs to his knees, with clearly visible details in dark grey: dark buttons, a breast pocket with pens, large hip pockets outlined in grey, and dark brown leather gloves. Dark grey trousers and heavy black boots, empty-handed.",
 "alan": "A young man in his twenties with bright golden-yellow blond hair and goggles with cyan lenses pushed up on his forehead, in teal mechanic's coveralls with clearly visible details: a brown leather tool belt with pouches and spanners at the waist, darker teal knee patches and chest pockets, sleeves rolled to the elbow. Brown work boots, empty-handed.",
 "ryman": "An ancient elder, thin, with long straight white hair to his shoulders and pale wrinkled skin, in a fitted ceremonial jacket of fine brown fabric that reaches his hips, open over a white undershirt, with clearly visible details: a long flap of black fabric hanging down the front from collar to belt, a dark brown belt, gold trim at the cuffs. Close-fitting brown trousers and black shoes, empty-handed.",
 "soldier": "A soldier in close-fitting black body armour and a sealed black helmet with a narrow glowing cyan visor slit, with clearly visible details: a dark red belt, dark grey plates at the shoulders, elbows and knees, black gloves. Black armoured boots, empty-handed.",
 "carrier": "A grey-skinned man with an ash-grey face and grey hands, in a close-fitting long-sleeved red tunic with the hood up and close-fitting red trousers, with clearly visible details: a steel sash of armour plates across his chest from shoulder to hip, a dark red belt, dark boots, empty-handed.",
 "scout": "A man with ash-grey skin the colour of stone, grey face and grey hands, in a close-fitting long-sleeved red tunic with the hood up and close-fitting red trousers, with clearly visible details: a gold sash at the waist, dark red cuffs, dark boots, empty-handed.",
 "gan": "A clean-shaven man with ash-grey skin the colour of stone, grey face and grey hands, in a close-fitting long-sleeved deep crimson tunic with the hood up and close-fitting crimson trousers, with clearly visible details: a gold sash at the waist, small square gold and blue badges covering the front of the tunic, a small glass reservoir hanging at his belt, dark boots, empty-handed.",
 "redman": "A tall man in a close-fitting long-sleeved red tunic with a deep hood that hides his face in black shadow, two small glowing yellow eyes in the dark of the hood, close-fitting red trousers, with clearly visible details: a gold sash at the waist, dark red cuffs, dark boots, empty-handed.",
 "woman": "A crafty old saleswoman with grey hair tied back in a bun and a lined face, in a close-fitting long-sleeved dark purple bodice and close-fitting dark purple leggings, with clearly visible details: a narrow lilac shawl around her shoulders tied at the chest, a black belt, dark shoes, empty-handed.",
}
out = {}
for k, d in D.items():
    she = k == "woman"
    noun = "woman" if she else ("soldier" if k == "soldier" else "man")
    out[k] = HEAD.format(n=noun, p="her" if she else "his") + d + TAIL.format(feet="feet")
json.dump(out, open("prompts.json", "w"), indent=1)

# creatures (Doug, 2026-12-19): bipeds on the same turnaround; the bear its own
C = {
 "shambler": ("creature", "its", "An upright lab-grown zombie, gaunt, with rotting mottled green skin, dark purple-brown wounds and torn patches across its chest and arms, ragged dark grey trousers in tatters, bare green feet, a bald head with glowing pale green eyes and a slack jaw, empty-handed."),
 "squishy": ("creature", "its", "A lumpy flesh golem, broad and heavy, with pinkish-brown skin covered in thick dark stitched seams, a small bald head sunk between massive shoulders with small glowing yellow eyes, long thick arms ending in huge fists, short thick legs, a ragged dark brown loincloth with a rope belt, bare feet."),
 "robot": ("robot", "its", "A bulky, boxy bipedal security robot, heavy and armoured like a walking safe: grey steel plates, a square boxy head with a single glowing red eye, a broad box chest with a glowing cyan screen set in its front, thick blocky arms with square fists, thick blocky legs with flat square feet, dark grey joints."),
}
for k, (noun, pos, d) in C.items():
    out[k] = HEAD.format(n=noun, p=pos) + d + TAIL.format(feet="feet")
out["bear"] = ("character turnaround sheet for a 3D modeller: the same animal shown twice at the same scale, on the left from the front, on the right in profile "
               "from its left side facing left. A fast mutated bear standing square on all fours, lean and long-legged, with shaggy dark brown fur, "
               "a row of large pale ivory bone spikes jutting up along its spine from neck to tail, each spike long and sharp and clearly visible against the dark fur, "
               "and large glowing bright green eyes. Legs straight and apart, the four legs clearly separate, whole animal from head to tail, "
               "orthographic, even flat studio lighting, plain white background, clay-like game asset render")
json.dump(out, open("prompts.json", "w"), indent=1)

# more things (QUEUE.md, 2026-12-19)
out["hunter"] = (HEAD.format(n="soldier", p="his") + "A Protomac sniper, lean, in a green camouflage battle suit with darker green and brown blotches, "
    "a green combat helmet with goggles, with clearly visible details: a dark brown webbing belt with pouches, dark gloves, knee pads. "
    "Dark brown combat boots, empty-handed." + TAIL.format(feet="boots"))
OBJ = ("turnaround sheet for a 3D modeller: the same {n} shown twice side by side at the same scale, on the left from the front, "
       "on the right in profile from its left side facing left. {d} Whole {n} in view, orthographic, even flat studio lighting, "
       "plain white background, clay-like game asset render")
out["toaster"] = OBJ.format(n="robot", d="A small boxy grey security robot shaped like a toaster: a squat rounded-rectangle steel body with "
    "two long dark slots on top, a small round dark sensor eye on the front, dark grey seams and rivets, and four short stubby legs underneath.")
out["insect"] = OBJ.format(n="insect", d="A giant bee-like flying insect seen with its wings spread: a dark glossy black-brown shell, a rounded "
    "abdomen with dark brown bands, a large glowing red eye, six thin dark legs tucked under it, and four large pale translucent wings held out "
    "flat from its back.")
out["rat"] = OBJ.format(n="animal", d="A giant brown sewer rat standing square on all fours, lean, with coarse brown fur, a long bare pink tail "
    "held out straight behind it, pink feet and ears, and a glowing red eye. Legs straight and apart, the four legs clearly separate.")
json.dump(out, open("prompts.json", "w"), indent=1)
