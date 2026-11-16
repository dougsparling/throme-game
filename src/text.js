// Every piece of text the game shows, in one place for editing. Code
// elsewhere looks things up here; nothing on screen is written anywhere else.
//
// The font is upper case only, with letters, digits and . , - ' " : ! ?
// (no brackets or slashes). Inside a "..." string a double quote is \". A
// blank line, \n\n, splits paragraphs on a story page. Story pages wrap at
// 52 letters a line; the help screen at 58.
//
// Entries written as `(name) => \`...${name}...\`` are filled in by the game
// (a character's name, a count). Keep the ${...} parts; change the words round them.
//
// Where a line comes from the campaign it says so in the code that uses it,
// or in docs/. The wording here is invented for the game unless noted.

// ---- names ------------------------------------------------------------------

// The party, by character id.
export const NAMES = {
  jasper: 'JASPER',
  michael: 'MICHAEL',
  atlas: 'ATLAS',
  thomas: 'THOMAS',
  malloc: 'MALLOC',
  judas: 'JUDAS',
  burke: 'BURKE',
};

// Places, by area id: the label on the map, and the banner when an area is cleared.
export const PLACES = {
  village: 'THE VILLAGE',
  regan: 'THE REGAN CAMP',
  saigon: 'SAIGON',
  subway: 'SAIGON SUBWAY',
  ruins: 'RUINS',
  road: 'THE ROAD NORTH',
  cisguard: 'CISGUARD',
  ambush: 'AMBUSH',
  concourse: 'THE CONCOURSE', // on Molunis, the far side of the gate
  lab: 'LABORATORY',          // on Molunis: optional, with Burke in it
  spaceport: 'THE SPACEPORT', // on Molunis, in the south-east corner
  raid: 'RAIDING PARTY',      // a buggy caught on the Molunis map
};

// ---- the story ----------------------------------------------------------------

// Each beat of the story, by the id it has in story.js. `title` heads its
// pages; `goal` is the objective shown on the map; `reminder` is what Ryman
// says if the party visits him before the objective is done.
export const BEATS = {
  intro: {
    title: "THE BOOK OF TOLOWAY",
    pages: [
      "THROME. A THOUSAND YEARS AGO A CALAMITY CAST THE WORLD INTO PERPETUAL DARKNESS, WITH ONLY THE NIGHTSTAR IN THE SKY AS A DIM REMINDER OF WHAT WAS.\n\nSCATTERED TRIBES SCAVAGE AND LIVE BY STARLIGHT, AND THE FEW REMAINING GIFTS FROM ANTIQUITY ARE CHERISHED AND CALLED MAGIC.",
      "THE TOLOWAY TRIBE WANDERS IN A CONVOY OF MAGIC VEHICLES CALLED THE VILLAGE.\n\nTHEIR ELDERS CONSULT A TORN AND TATTERED TEXT, THE BOOK OF TOLOWAY, FOR WORD OF THE FORGE. IT IS SAID THE FORGE WILL PROVIDE A LIFE OF PLENTY FOR ALL, AND THE TOLOWAYS SEARCH FOR CLUES AS TO ITS WHEREABOUTS.",
      "IN THE SODAM DESERT THE VILLAGE HAS FOUND A TRIBE WILLING TO TRADE: THE REGANS. THE PARTY, LED BY JASPER TOLOWAY, RIDES OUT TO THEIR CAMP IN AN OLD TRANSPORT.",
      "DURING THE TRADE, RIDERS FROM A NOTORIOUSLY SAVAGE TRIBE KNOWN AS THE PROTOMAC SUDDENLY SKIM THE CAMP.\n\nSOMEHOW, THEY KNOW JASPER'S FACE. IT SEEMS THEY HAVE BEEN HUNTING THE TOLOWAYS, AND NOW THEY HAVE FOUND THEM.",
    ],
    goal: "DRIVE THE PROTOMAC FROM THE CAMP",
    reminder: "THE REGANS ARE UNDER ATTACK, AND WE BROUGHT IT ON THEM.\n\nGO BACK AND HELP THEM.",
  },
  pages: {
    title: "AN OLD REGAN WOMAN",
    pages: [
      "YOU. TOLOWAY. TAKE THESE BEFORE THE RIDERS COME BACK.\n\nPAGES OF A BOOK, FROM A MAN IN RED. HE SAID THE TOLOWAYS WOULD PAY HANDSOMELY FOR THEM. ODD MAN, ALWAYS SMILING...",
      "TAKE THEM TO YOUR TRIBE. IF THEY HELP YOU AGAINST THE PROTOMAC, THAT IS PAYMENT ENOUGH FOR US.",
    ],
    goal: "TAKE THE PAGES TO RYMAN",
  },
  toSaigon: {
    title: "ELDER RYMAN",
    pages: [
      "RYMAN LISTENS TO YOUR RECOUNTING OF THE EVENTS IN THE CAMP, HIS EXPRESSION DROPPING AT EACH TURN.\n\n'A SHAME ABOUT THE REGAN, ANOTHER TRIBE LOST TO PROTOMAC FOOLISHNESS...'\n\n",
      "HOWEVER, THESE PAGES THESE ARE FROM THE BOOK OF TOLOWAY, WE THOUGHT THEM LOST.\n\nTHEY MAKE FREQUENT MENTION OF A CITY TO THE EAST: SAIGON, BUT SAY LITTLE OF WHAT IS THERE.",
      "THE PROTOMAC HAVE CHASED US ACROSS THE SODAM. BUT IT MAY BE THAT SAIGON IS WHAT THEY ARE REALLY AFTER.\n\nGO AND SEE. YOU MAY WANT TO EXPLORE THIS AREA FURTHER, I'VE MARKED SOME PROMISING AREAS ON YOUR MAP. THIS DISTANT PART OF THE WORLD HAS THE POTENTIAL FOR VALUABLE FINDS.",
      "OH, AND KEEP THE OLD TRANSPORT, YOU'LL NEED IT. ALAN TELLS ME IT HAS STARTED... TALKING.\n\nIT CALLS ITSELF THE ORION. I HOPE IT, OR PERHAPS HE, PROVES A HELPFUL ALLY.",
    ],
    goal: "EXPLORE SAIGON",
    reminder: "SAIGON LIES TO THE EAST. FIND OUT WHAT THE PROTOMAC WANT WITH IT.\n\nAND COME BACK. ALL OF YOU.",
  },
  saigon: {
    title: "SAIGON",
    pages: [
      "DEEP IN THE SUBWAY, THE KLEIN TRIBE HAVE BEEN FORCED TO TAKE REFUGE, NEARLY WIPED OUT.\n\nTHEY BEG THE PARTY FOR SAFE PASSAGE, AND SO BOTH GROUPS MAKE THEIR WAY BACK UP TO THE SURFACE",
      "HOWEVER, THE PROTOMAC HAVE REGROUPED OUTSIDE WITH A FORCE TOO LARGE TO OVERCOME.\n\nTHEIR LEADER, SARI ZAI, CLAIMS THE KLEIN HAVE DESECRATED THIS SACRED SITE WITH THEIR PRESENCE.",
      "SHE GESTURES TO A CUBE OF GLASS STANDING IN THE HEART OF THE CITY, CONTAINING A MASSIVE DOOR, SEEMINGLY TO NOWHERE. SHE CLAIMS IT IN THE NAME OF THE PROTOMAC AS A MOST HOLY ARTIFACT.\n\nHOWEVER, SHE IS WILLING TO OVERLOOK THE INDISCRETION OF THE KLEIN IN EXCHANGE FOR ANOTHER SUCH ARTIFACT...",
      "SHE DESCRIBES A SMALL PAPER TOKEN, WHICH SHE CALLS A TICKET, AND SAYS THE KLEIN MAY GO FREE IN EXCHANGE FOR IT.\n\nTHE PARTY AGREES TO TAKE THE REQUEST BACK TO THE ELDERS THAT SAFEGUARD IT."
    ],
    goal: "REPORT TO RYMAN AT THE VILLAGE",
  },
  toCisguard: {
    title: "ELDER RYMAN",
    pages: [
      "THE PARTY DESCRIBES THE EVENTS IN SAIGON, AND RYMAN LISTENS INTENTLY.\n\nAFTERWARD, THE ELDERS CONSULT THE BOOK OF TOLOWAY IN PRIVATE, AND SOON RYMAN RETURNS, LOOKING UNCERTAIN.",
      "'THE CUBE HOLDS A JAUNT GATE, AND THE TICKET WOULD OPEN IT.\n\nTHE ELDERS HAVE KEPT THAT TICKET FOR GENERATIONS WITHOUT KNOWING WHAT IT WAS FOR.",
      "BUT A GATE GOES SOMEWHERE, AND THE TICKET HOLDS NO CLUES.\n\nUNTIL WE KNOW WHERE, IT IS TOO DANGEROUS TO TURN OVER TO THE PROTOMAC. NOT EVEN FOR THE LIVES OF THE KLEIN.",
      "THE SCAPERS WILL KNOW. THEY DREAM IN A HIGHER PLACE, AND REMEMBER WHAT THE REST OF US HAVE FORGOTTEN.\n\nTHE BOOK NAMES THEIR FORTRESS: CISGUARD, FAR TO THE NORTH. GO AND ASK THEM.",
      "THE LAND BETWEEN IS ALIGHT IN PERPETUAL FLAME, A \"GIFT\" FROM THE ANCIENTS.\n\nPROCEED CAREFULLY AND BRING ONLY YOUR STRONGEST.'",
    ],
    goal: "ASK THE SCAPERS AT CISGUARD",
    reminder: "CISGUARD LIES FAR TO THE NORTH, PAST THE BURNING LAND. CROSS IT SLOWLY.\n\nTHE SCAPERS WILL NOT WELCOME YOU, BUT YOU MUST OBTAIN THE KNOWLEDGE AT ANY COST.",
  },
  cisguard: {
    title: "CISGUARD",
    pages: [
      "THE SCAPERS LIE DREAMING IN THEIR PODS WHILE SILVER MACHINES GUARD THE WALLS.\n\nINSIDE, JASPER REMEMBERS THE PLACE. HANS TOLOWAY CAME HERE ONCE, AND JASPER CARRIES HIS MEMORIES.",
      "THEY ANSWER THE SINGLE QUESTION THE PARTY CAME TO ASK.\n\nTHE TICKET WORKS ON ANY GATE. HOWEVER, THE SAIGON GATE LEADS TO ONE PLACE ONLY: MOLUNIS, A LOST CITY SO DISTANT, EVEN THE SCAPERS CANNOT REACH IT WITH THEIR THOUGHTS.",
      "THE SCAPERS HAVE BROUGHT THE ORION TO THE FACILITY.\n\nTHE VILLAGE IS AT THE NEXT RENDEZVOUS, BACK ACROSS THE BURNING LAND. RYMAN MUST HEAR THIS.",
    ],
    goal: "REPORT TO RYMAN AT THE VILLAGE",
  },
  toMolunis: {
    title: "ELDER RYMAN",
    pages: [
      "'MOLUNIS!' RYMAN STARTS LEAPS TO HIS FEET DURING YOUR DEBRIEF. 'THE BOOK SPEAKS OF IT.\n\nA MARVEL EVEN IN THE TIME OF THE ANCIENTS, A PLACE THAT DREW THE BEST AND BRIGHTEST TO PROJECTS AND WORKS BEYOND IMAGINATION. NOW, IT IS... OR WAS, UNREACHABLE, SO LITTLE IS KNOWN ABOUT ITS PRESENT STATE. I MUST CONFER WITH THE OTHERS.'",
      "LATER, RYMAN RETURNS. 'THE ELDERS HAVE ARGUED IT THROUGH. JENKINS SAYS IT IS NOT WORTH THE RISK. FARRADAY DOES NOT TRUST THE GATES. YEOMAN WOULD SETTLE THE FAR SIDE.\n\nBUT IT IS NONETHELESS DECIDED...",
      "THE PROTOMAC WILL HAVE THEIR TICKET, SO THE KLEIN MAY GO FREE.\n\nBUT YOU WILL SEE THE FAR SIDE OF THAT GATE BEFORE THEY DO.",
      "I DO NOT WISH TO SAY MORE, FOR FEAR IT MAY NOT COME TO PASS, BUT FOR NOW...\n\nTAKE THIS WITH YOU: A VIAL OF SCHEMATIC CRYSTAL, AS OLD AS THE BOOK. KEEP IT SAFE.",
      "TAKE THOMAS ZACKARY WITH YOU, HIS EXPERTISE MAY COME IN HANDY, AND HE CAN OPERATE THE GATE ON THE FAR SIDE.'",
      "BEHIND RYMAN, THOMAS CLEARS HIS THROAT.\n\n'MAY BE ABLE TO OPERATE IT. MOSTLY I JUST WANT TO BE FIRST TO SEE WHAT'S OVER THERE.'",
    ],
    goal: "TAKE THE GATE IN SAIGON",
    reminder: "THE GATE IS WAITING IN SAIGON. GO THROUGH IT BEFORE THE PROTOMAC DO.",
  },
  // Arriving on Molunis for the first time, and dropped straight into the
  // hall. The concourse, the window, the flashing sky and the greeting
  // (quoted from the chapter 3 notes) are from the campaign, and so are the
  // drones coming out of the Forge.
  molunis: {
    title: "MOLUNIS",
    pages: [
      "THE GATE TAKES THE PARTY IN SAIGON AND SETS THEM DOWN IN A LONG, OPEN ROOM OF WHITE STONE AND GLASS.\n\nBEYOND THE GLASS LIES A VAST RED LAND, EMPTY OF LIFE, UNDER A CLOUDED SKY THAT FLASHES WITHOUT END.",
      "A VOICE GREETS THEM: 'WELCOME TO THE MOLUNIS SAIGON CONCOURSE. UNAUTHORIZED ACCESS IS RESTRICTED TO DESIGNATED AREAS ONLY. SUPPORT PERSONNEL WILL BE ALONG SHORTLY TO ASSIST YOU.'",
      "NOBODY COMES. SOMETHING ELSE DOES: AN ANGRY, DRONING NOTE FROM THE FAR END OF THE HALL, RAPIDLY INCREASING IN PITCH AND VOLUME.",
      "THOMAS DROPS HIS BAG. 'I'LL HOLD THE GATE, YOU GO AHEAD AND TRY NOT TO GET YOURSELVES KILLED. FAILING THAT, COME BACK AND I'LL SEE WHAT I CAN DO.'",
    ],
    goal: "REACH THE FORGE",
    reminder: "THE FORGE IS AT THE FAR END OF THE CONCOURSE.",
  },
  // The party reaches the Forge. Its look and the console are from the
  // chapter 3 notes; the man in red stopping the drones with the Forge's
  // crystal is from the session log. The haulers and the Orion are as before.
  forge: {
    title: "THE FORGE",
    pages: [
      "IT FILLS A ROOM TALLER THAN ALL THE REST: A TANGLE OF METAL SCAFFOLDS THAT RISE TWISTING INTO THE AIR, HUNG WITH INSTRUMENTS, ON SUPPORTS THAT GRIP THE FLOOR LIKE ROOTS.\n\nANY TOLOWAY KNOWS THE LEGENDS THROUGH AND THROUGH: AT LONG LAST, THIS IS THE FORGE.",
      "A CONSOLE BESIDE IT ASKS, IN THE VOICE THAT GREETED THEM, FOR AUTHORIZATION AND SCHEMATICS.\n\nTHEN A MAN IN RED ROBES STEPS OUT FROM BEHIND IT, AND THE DRONES IN THE HALL STOP WHERE THEY HANG.",
      "HE HAS NO USE FOR THE FORGE. HE ASKS THE CONSOLE ONE THING: WHERE THE SPACEPORT IS.\n\nFAR TO THE SOUTH-EAST, IT TELLS HIM. HE THANKS IT, AND IS OUT OF THE DOOR AND AWAY ON A HAULER BEFORE ANYONE THINKS TO STOP HIM.",
      "OUTSIDE, LONG GRAV HAULERS WAIT ON PARKING TRACKS. THEY HAVE NO COCKPITS, ONLY MINDS OF THEIR OWN, AND MOST OF THOSE MINDS ARE LONG GONE. ONE TRACK IS EMPTY.\n\nONE HAULER STILL ANSWERS. IT IS SLOW, BUT IT WILL CARRY THEM.",
      "OUT ON THE SAND, MORE DRONES ARE STILL ON THEIR ROUNDS. NOTHING HAS TOLD THEM TO STOP.\n\nTHEY ARE FASTER THAN THE HAULER.",
      "THE ORION STAYS BEHIND IN SAIGON. THE GATE WILL TAKE THE PARTY BACK TO IT WHENEVER THEY RETURN TO THE CONCOURSE.",
    ],
    goal: "FOLLOW HIM TO THE SPACEPORT",
    reminder: "THE MAN IN RED WENT TO THE SPACEPORT ON MOLUNIS. FIND OUT WHAT HE WANTS THERE.",
  },
  // The end of the spaceport. The man in red, the beacon and the ships are
  // Doug's brief; what he says is invented. Nobody in the game has a name
  // for the people in the ships yet, so the pages do not use one.
  beacon: {
    title: "THE BEACON",
    pages: [
      "AT THE END OF THE PAD STANDS A MAST, AND AT ITS FOOT THE MAN IN RED, WITH ONE HAND ON A CONSOLE.\n\nHE DOES NOT RUN. HE SMILES, AND THE LAMP AT THE TOP OF THE MAST BEGINS TO TURN.",
      "'THEY LEFT A THOUSAND YEARS AGO, AND THEY HAVE WANTED TO COME HOME EVER SINCE. IT SEEMED RUDE TO KEEP THEM WAITING.'\n\nTHEN HE IS GONE.",
      "THE SKY ANSWERS. LIGHTS, FALLING, AND SLOWING AS THEY FALL: SHIPS.\n\nWHOEVER IS IN THEM WILL WANT THE FORGE AND THE GATE, AND BOTH ARE IN THE CONCOURSE.",
      "THE HAULER IS WHERE THE PARTY LEFT IT. IT IS A LONG WAY BACK.\n\nWHATEVER COMES OUT OF THOSE SHIPS MUST NOT REACH THE CONCOURSE.",
    ],
    goal: "PROTECT THE CONCOURSE",
    reminder: "SHIPS ARE LANDING ON MOLUNIS. NOTHING THAT COMES OUT OF THEM MUST REACH THE CONCOURSE.",
  },
  // The raid is beaten. Invented.
  held: {
    title: "THE CONCOURSE",
    pages: [
      "THE LAST BUGGY BURNS ON THE SAND, AND THE CONCOURSE STILL STANDS.\n\nTHE SHIPS SIT WHERE THEY CAME DOWN, DARK AND SILENT. NOBODY ELSE COMES OUT OF THEM.",
      "THE BEACON IS STILL LIT. THERE WILL BE MORE.",
    ],
    goal: "TO BE CONTINUED",
    reminder: "THE CONCOURSE IS HELD, FOR NOW.\n\nTHAT PART OF THE STORY IS NOT BUILT YET.",
  },
};

// Shown when the Orion reaches the shut-down line on the way to Cisguard.
export const LINE_PAGES = [
  "THE ORION SLOWS, SETTLES ONTO THE SAND, AND GOES DARK.\n\nSOMETHING AHEAD HAS REACHED OUT AND SWITCHED IT OFF. THE SCAPERS KNOW THE PARTY IS COMING.",
  "CISGUARD IS STILL A LONG WAY NORTH, AND THERE IS ONLY AN OLD ROAD.\n\nTHE PARTY WALKS.",
];

// Going through the gate after the first time, each way.
export const GATE = {
  toMolunis: ["THE GATE OPENS, AND THE PARTY STEPS THROUGH INTO THE CONCOURSE.\n\nTHE HAULER IS WHERE THEY LEFT IT."],
  toThrome: ["THE PARTY STEPS BACK THROUGH THE GATE INTO SAIGON, WHERE THE ORION IS WAITING."],
};

// Shown when someone is found in a ruin. The game adds one more page saying
// whether they joined the party or went to wait at the Village (see VILLAGE).
export const RESCUES = {
  malloc: {
    title: "MALLOC",
    pages: [
      "A MAN IS STUCK IN THE WALL. HALF OF HIM, ANYWAY. THE OTHER HALF IS INSIDE THE STONE, AND HIS SKIN RIPPLES WHERE THE TWO MEET.\n\nIT APPEARS HE HAS BEEN THERE SOME TIME AND IS MORE EMBARASSED THAN CONCERNED.",
      "IT TAKES THE WHOLE PARTY, PULLING AND PRYING, BEFORE THE WALL LETS GO OF HIM AND HE SPILLS OUT ONTO THE STREET.\n\nTHERE IS A NUMBER ON HIS ARM: M-A110C.",
      "'MALLOC. WELL, THAT'S THE NAME ON THE ARM, NOT THE NAME I WAS BORN WITH -- I DON'T REMEMBER THAT ONE.\n\nARE THE RUMOURS TRUE, DO YOU TOLOWAYS FIGHT FOR KNOWLEDGE? IF SO, I WOULD BE PLEASED YOU JOIN YOUR CAUSE.'",
    ],
  },
  judas: {
    title: "JUDAS JENKINS",
    pages: [
      "THE LAST OF THE PROTOMAC FALLS, AND THE SHOOTING STOPS.\n\nBESIDE A CONTAINER IN THE WAREHOUSE, WHERE THERE WAS NOTHING A MOMENT AGO, A SKINNY MAN WITH LONG RED HAIR STANDS UP, RIFLE FIRST.",
      "'JUDAS JENKINS. S-S-SO GLAD TO S-SEE YOU. T-T-TWO DAYS THEY HAD ME IN HERE...\n\nANYWAY, ANY ENEMY OF THEIRS IS A F-F-FRIEND OF MINE. YOU MIGHT THINK ME SLOW FROM MY S-S-STUTTER BUT I'M QUICK ON THE DRAW.'",
    ],
  },
  burke: {
    title: "DR. BURKE SATERLEE",
    pages: [
      "BEHIND THE BARRICADE A SMALL, BALDING MAN IN A STAINED SURGEON'S COAT LOOKS UP FROM A WORKBENCH AND SQUINTS THROUGH THICK SPECTACLES.\n\nBESIDE HIM STANDS ANOTHER OF THE CREATURES. THIS ONE IS BIGGER, AND IT IS NOT ATTACKING.",
      "'OH, DO NOT MIND THE OTHERS. EARLY DRAFTS. THE VATS HERE ARE MARVELLOUS, BUT I RUSHED THE STITCHING.\n\nTHIS IS SQUISHY. HE IS THE FINISHED PIECE. PLEASE DO NOT TOUCH HIM.'",
      "'DR. BURKE SATERLEE. I CAME FOR THE EQUIPMENT AND STAYED RATHER LONGER THAN I MEANT TO, THE WAY OUT BEING FULL OF DRAFTS.\n\nYOU HAVE A VEHICLE? SPLENDID. COME ALONG, SQUISHY.'",
    ],
  },
};

// Shown when the party uses a terminal, by area. The area is cleared when
// the last page is turned, and the story's next beat follows.
export const TERMINALS = {
  cisguard: {
    title: "THE TERMINAL",
    pages: [
      "THE TANKS CONTINUE UP THE WALLS FURTHER THAN THE DIM LIGHT. IN EACH ONE A PERSON HANGS, THIN AS A BUNDLE OF STICKS, A CABLE IN THE BACK OF THE SKULL.\n\nNONE OF THEM REACT TO THE PARTY'S PRESENCE.",
      "ONE TERMINAL IS STILL LIT. A KEY IS TENTATIVELY PRESSED, AND FOR A LONG TIME NOTHING HAPPENS.\n\nTHEN LETTERS CRAWL ACROSS THE SCREEN, ONE AT A TIME.",
      "'PLEASE, WHILE YOU HAVE GOTTEN THROUGH OUR DEFENSES, WE HAVE LITTLE OF VALUE TO YOU, UNLESS YOU SEEK INFORMATION?'",
    ],
  },
};

// ---- the title, help and game over screens ------------------------------------

export const TITLE = {
  name: 'THROME',
  continue: 'CONTINUE',
  newGame: 'NEW GAME',
  newGameWarning: 'THIS ERASES THE SAVED GAME',
  options: 'OPTIONS',
  back: 'BACK',
  hint: 'ATTACK TO CHOOSE',
  optionsHint: 'ATTACK TO CHOOSE, JUMP TO GO BACK',
};

// The help screen, opened with H (or from a menu). Headings start with a
// colon; a line with a bar in it is a control and its keys. It scrolls, so
// it can be any length. `touch` is true when the page is being played by
// touch: the controls and anything said about the mouse differ.
export function help(touch) {
  const aimer = touch ? 'STICK' : 'MOUSE';
  return [
  ':CONTROLS',
  ...(touch ? [
    'MOVE|THE PAD ON THE LEFT',
    'ATTACK|THE STICK ON THE RIGHT',
    'JUMP|THE BUTTON BESIDE IT, OR UP',
    'MENU|MENU, TOP RIGHT',
    'AIM|DRAG THE STICK, OR TAP FOR THE NEAREST',
    'LOOK AHEAD|DRAG THE STICK TOWARD EITHER SIDE',
  ] : [
    'MOVE|ARROWS OR WASD',
    'ATTACK|CLICK, X OR SHIFT',
    'JUMP|Z, SPACE OR UP',
    'MENU|ENTER OR TAB',
    'AIM|MOUSE',
    'LOOK AHEAD|MOUSE TOWARD EITHER SIDE',
  ]),
  'IN AN AREA, MENU SWAPS CHARACTER, ON THE GROUND. ON THE MAP IT OPENS A MENU: SWAP, HELP, MUTE, FULL SCREEN.',
  'EVERYWHERE ELSE, ATTACK CHOOSES AND JUMP GOES BACK. IN STORY TEXT, ATTACK GOES ON AND JUMP SKIPS THE REST. ON THE MAP IN A RAID, JUMP CHANGES PARTY.',
  ...(touch ? [] : ['KEYBOARD ONLY|H HELP, M MUTE, ESCAPE BACK, R RELOADS THOMAS EARLY']),
  ':THE PARTY',
  'UP TO FOUR GO OUT. CHOOSE THEM, AND RAISE THE FALLEN, FROM THE ROSTER AT THE VILLAGE. ON MOLUNIS, THOMAS SEES TO CRYSTAL AT THE CONCOURSE.',
  `JASPER FLIES ON A PIECE OF SCRAP. HOLD ATTACK TO LIFT DEBRIS OR A SMALL MACHINE, RELEASE TO THROW IT. A BIG MACHINE IS ONLY DRAGGED TOWARD HIM, AND A TOWER GUN IS HELD STILL AND CANNOT FIRE. MICHAEL STEERS HIS ARROWHEAD WITH THE ${aimer}. THOMAS AND MALLOC SHOOT. ATLAS SWINGS.`,
  `JUDAS: HOLD TO AIM. JUMP AT A WALL TO CLING, JUMP AGAIN TO SPRING OFF. BURKE: SQUISHY FOLLOWS THE ${aimer}, STOPS ANY SHOT THAT HITS HIM, AND HURTS WHATEVER PUSHES PAST HIM. SEND HIM IN FIRST.`,
  ':AREAS',
  'REACH THE FAR END OF AN AREA TO CLEAR IT. AT THE CAMP, KILL EVERY RAIDER FIRST. SAIGON GOES ON UNDERGROUND: DROP DOWN THE STAIRWELL. RUINS ARE OPTIONAL: GRAB THE CACHE, OR FIND WHO IS INSIDE.',
  'OUT ON THE RED SAND, THE LABORATORY IS OPTIONAL TOO: SOMEONE IS INSIDE, PAST A GREAT MANY SLOW THINGS THAT TAKE A LOT OF KILLING.',
  'CISGUARD HAS NO FAR END. USE THE TERMINAL IN THE LAST ROOM. ITS MACHINES: THE BOX BOUNCES AS SOON AS IT SEES YOU, LEAPS WILDLY, AND HAS TO COOL AFTER. THE WHEELED ONE CLIMBS ANYTHING AND SHOCKS FROM CLOSE BY. THE BIG ONE IS SLOW: DO NOT STAND UNDER ITS ARM.',
  'DRONES HANG BACK AND SHOOT. THEIR EMITTERS LIGHT UP JUST BEFORE THEY FIRE: MOVE.',
  'THE SPACEPORT IS HARD. ITS TOWER GUNS FIRE BURSTS AT WHOEVER THEY CAN SEE: A DECK OVERHEAD IS COVER, AND SO IS THE FOOT OF THE TOWER. DRONES KEEP COMING FROM BOTH SIDES UNTIL YOU REACH THE PAD, SO KEEP MOVING.',
  'RAIDERS: RUN THEIR BUGGIES DOWN ON THE MAP BEFORE ONE REACHES THE CONCOURSE. RED ARROWS POINT TO THEM. A FIGHT IS WON BY DESTROYING THE BUGGY. THE SOLDIERS KEEP THEIR DISTANCE AND FIRE IN BURSTS OF THREE. EACH HAS A FORCE FIELD THAT STOPS ONE HIT AND COMES BACK IN TWO SECONDS: HIT THEM AGAIN QUICKLY. NOW AND THEN ONE JETS UP OVER YOUR HEAD AND FIRES DOWN: KEEP MOVING. THE BUGGY ALSO LOBS SHELLS, FROM ANY DISTANCE. THE GROUND GLOWS RED WHERE ONE WILL LAND: GET OFF IT.',
  'ONCE THE SHIPS ARE DOWN, JUMP ON THE MAP SENDS A SECOND PARTY OUT FROM THE CONCOURSE IN ANOTHER HAULER, MADE UP OF WHOEVER WAS WAITING THERE. JUMP AGAIN GOES BACK AND FORTH BETWEEN THE TWO.',
  ':THE MAP',
  'STEER THE ORION AND PRESS ATTACK ON A PLACE TO ENTER. TRY TO AVOID PATROLS AND OTHER HAZARDS ON THE MAP',
  ':',
  'DEATH IS PERMANENT. LOSE EVERYONE AND IT IS OVER. THE GAME SAVES ON THE MAP.',
  ];
}

// The page around the canvas (index.html): the keyboard hint under it, what
// the page says when a phone is held upright, and the touch menu button.
export const PAGE = { hint: 'H: help', turn: 'TURN YOUR PHONE SIDEWAYS', menu: 'MENU' };

export const HELP_BACK = 'UP AND DOWN TO SCROLL. JUMP TO GO BACK.';

// The ending's epilogue: it crawls up the sky over the last scene, a
// paragraph at a time, wrapped to `wrap` letters. The last entry is where it
// stops. Invented, and a placeholder: the story that leads here is not
// written yet.
export const ENDING = {
  wrap: 30,
  epilogue: [
    'THE NIGHTSTAR HELD THE SUN FOR A THOUSAND YEARS, AND THROME LIVED ON WHAT LITTLE IT LET FALL.',
    'THAT MORNING THE FLASHFIRES WENT OUT. THEY HAVE NOT COME BACK.',
    'PIECES OF THE SHELL FELL FOR DAYS, AND BURNED AWAY TO NOTHING HIGH ABOVE THE RUINS. THE TRIBES CAME OUT TO WATCH. NOBODY HAD A WORD FOR THE COLOUR OF THE SKY.',
    'THE CRYSTAL GREW QUIET. ONE BY ONE THE OLD MACHINES STOPPED ANSWERING. WHAT THE TRIBES CALLED MAGIC WAS LEAVING THE WORLD, AND FEW WERE SORRY TO SEE IT GO.',
    'THE TOLOWAYS NEVER FOUND THE LIFE OF PLENTY THEIR BOOK PROMISED. THEY FOUND SOMETHING IT HAD NO PAGE FOR.',
    'THE VILLAGE STILL TRAVELS. IT STOPS MORE OFTEN NOW, AND FOR LONGER.',
    'IN THE SODAM, WHERE NOTHING HAD GROWN IN LIVING MEMORY, SOMETHING GREEN HAS COME UP THROUGH THE SAND.',
    'THE END',
  ],
};

export const GAME_OVER = {
  title: 'GAME OVER',
  caption: 'The efforts of the Toloways have failed, and Throme continues its descent into anarchy...',
  // When a raiding party reaches the concourse. The saved game is kept.
  concourse: 'The raiders have taken the concourse, and with it the Forge and the only gate home...',
  prompt: 'PRESS ATTACK',
};

// Under a story page while it is still being typed out.
export const STORY_PROMPT = 'ATTACK TO GO ON';

// ---- in an area -----------------------------------------------------------------

export const AREA = {
  exit: 'EXIT',
  down: 'DOWN',                     // over the way down into the next stage
  help: 'HELP',                     // over someone waiting to be rescued
  cleared: 'CLEARED',               // under the area's name when it is cleared
  ruinsBanner: 'RUINS',
  terminal: 'TERMINAL',             // over a terminal that clears the area
  labBanner: 'THE LABORATORY',
  subwayBanner: 'THE SUBWAY',
  spaceportBanner: 'THE SPACEPORT',
  protomacLeft: (n) => `PROTOMAC LEFT: ${n}`,
  landFirst: 'LAND FIRST',          // over someone who tried to swap in the air
};

// The swap menu.
export const SWAP = {
  title: 'SWAP',
  fallen: (name) => `${name} HAS FALLEN`,
};

// The menu start opens on the map.
export const PAUSE = {
  title: 'PAUSED',
  swap: 'SWAP CHARACTER',
  help: 'HELP',
  mute: 'MUTE SOUND',
  unmute: 'UNMUTE SOUND',
  full: 'FULL SCREEN',
  window: 'LEAVE FULL SCREEN',
  hint: 'ATTACK TO CHOOSE, JUMP TO GO BACK',
};

// ---- on the map -------------------------------------------------------------------

export const MAP = {
  enter: 'PRESS ATTACK TO ENTER',
  visit: 'PRESS ATTACK TO VISIT',     // the Village
  gate: 'PRESS ATTACK TO TAKE THE GATE',
  cleared: 'CLEARED',
  pickedClean: 'PICKED CLEAN',      // a finished ruin
  // Lines shown briefly across the map.
  onTheMap: (place) => `${place} IS ON THE MAP`,
  villageMoved: 'THE VILLAGE HAS MOVED ON',
  gateOpen: 'THE GATE IN SAIGON IS OPEN',
  patrolBroken: 'PATROL BROKEN',
  ruinPickedClean: 'THE RUIN IS PICKED CLEAN',
  ruinEmptied: 'NOBODY ELSE IS LEFT IN THE RUIN',
  labEmptied: 'THE LABORATORY IS EMPTY OF THE LIVING',
  flashfire: 'FLASHFIRE',
  lineClosed: 'NOTHING ON THE MAP LIES THIS WAY YET',
  shipsLanding: 'SHIPS ARE LANDING',
  raidBroken: 'RAIDING PARTY DESTROYED',
  raidersLeft: (n) => `RAIDERS LEFT: ${n}`,   // under the objective while the concourse is being defended
  // The second party, during a raid.
  dispatchHint: 'JUMP: SEND A SECOND PARTY',     // under that, while there is anyone at the concourse to send
  switchHint: 'JUMP: THE OTHER PARTY',           // and once they are out
  secondParty: 'A SECOND PARTY SETS OUT FROM THE CONCOURSE',
  thomasGoes: 'THOMAS TAKES UP HIS SHOTGUN AND GOES WITH THEM', // the second party, with Thomas in it
  otherParty: 'THE OTHER PARTY',
  otherCarriesOn: 'THE PARTY IS LOST. THE OTHER CARRIES ON.',
};

// ---- the Village ------------------------------------------------------------------

export const VILLAGE = {
  title: 'VILLAGE OF TOLOWAY',
  ryman: 'ELDER RYMAN',
  // The menu, and why an entry cannot be used right now.
  speak: 'SPEAK TO RYMAN',
  roster: 'PARTY ROSTER',
  rosterOff: 'NOBODY ELSE HAS JOINED',
  identify: 'IDENTIFY CRYSTAL',
  identifyOff: 'NO UNIDENTIFIED CRYSTAL',
  heal: 'HEAL',
  healNoCrystal: 'NO BIOMEDICAL CRYSTAL',
  healNobody: 'NOBODY IS WOUNDED',
  healHint: 'CHOOSE WHO TO HEAL',     // under the list of who can be healed
  healWhole: (name) => `${name} IS NOT WOUNDED`,
  leave: 'LEAVE',
  leaveOff: 'THE DRONES HOLD THE DOORS',  // at the concourse, until the Forge is reached
  toForge: 'ON TO THE FORGE',         // at the concourse, while the hall has still to be got through
  takeGate: 'THE GATE TO SAIGON',     // at the concourse, Molunis's hub. 18 letters at most, or it runs into the crystal list
  takeGateOff: 'NOT WHILE RAIDERS ARE COMING', // the gate cannot be taken while the concourse is being defended
  hauler: 'THE HAULER',               // under its picture at the concourse, when Thomas is not there
  thomas: 'THOMAS',                   // under his picture at the concourse
  // Why Thomas cannot see to crystal at the concourse.
  thomasMissing: 'THOMAS IS NOT HERE',
  thomasFallen: 'THOMAS HAS FALLEN',
  thomasOut: 'THOMAS IS WITH THE OTHER PARTY',
  waiting: 'DEBRIEF WITH RYMAN',
  // What the party holds.
  unidentified: 'UNIDENTIFIED',
  biomedical: 'BIOMEDICAL',
  reanimation: 'REANIMATION',
  // Ryman identifying crystal. The pieces are listed under the first line.
  // Each kind gets its page the first time it turns up, and never again.
  rymanIdentifies: 'LET ME SEE WHAT YOU HAVE BROUGHT.',
  found: (kind, count) => `${kind}: ${count}`,
  rymanOnBiomedical: "BIOMEDICAL CRYSTAL. THE COMMON KIND, AND WELCOME ALL THE SAME.\n\nIT KNITS FLESH AND BONE. BRING YOUR WOUNDED TO ME AND I WILL SPEND A PIECE ON EACH. IT IS NO USE TO YOU OUT THERE.",
  rymanOnReanimation: "REANIMATION CRYSTAL, RARE INDEED.\n\nIT CAN CALL THE FALLEN BACK INTO SERVICE, THOUGH THEY ARE NEVER QUITE THE SAME...",
  // What just happened.
  mended: (name) => `${name} IS MENDED`,
  rises: (name) => `${name} RISES WITH A SUDDEN SPASM AND GASP`,
  partyLost: 'THE PARTY IS LOST. ANOTHER MUST GO.',
  // Joining, from a rescue: the last page of it.
  joinsAfterRescue: (name) => `${name} JOINS THE PARTY.`,
  waitsAfterRescue: (name, place = 'THE VILLAGE') => `${name} IS RECRUITED, AND YOU INSTRUCT THEM TO WAIT AT ${place}.`, // `place` is the hub of the world they were found on
};

// Thomas at the concourse, doing for the party what Ryman does at the
// Village, and far less sure of it. Each list takes turns. A line on the
// roster or heal screen fits in 56 letters, names included. Invented.
export const THOMAS_LINES = {
  title: 'THOMAS ZACKARY',
  // Asked to come along, before the raid.
  refuses: [
    "'RYMAN SAID STAY. I AM VERY GOOD AT STAYING.'",
    "'AND WHO WOULD PATCH YOU UP? ME. BADLY. FROM HERE.'",
    "'I WOULD ONLY SLOW YOU DOWN. AND BLEED ON THINGS.'",
    "'SOMEONE HAS TO MIND THE BAG. IT IS A VERY GOOD BAG.'",
  ],
  // Looking at unidentified crystal. The pieces are listed under it.
  identifies: [
    'RYMAN DOES THIS BY LOOKING. I DO IT BY LOOKING, THEN GUESSING, THEN LOOKING AGAIN.',
    'HOLD IT TO THE LIGHT... NO, THE OTHER LIGHT. RIGHT. I AM FAIRLY SURE THESE ARE:',
    'IF I GET THESE WRONG, PLEASE TELL RYMAN IT WAS THE GATE. IT DOES THINGS TO CRYSTAL. PROBABLY.',
  ],
  // What each kind is for: once each, as with Ryman.
  onBiomedical: "BIOMEDICAL CRYSTAL. IT MENDS PEOPLE. BRING ME SOMEONE HURT AND I WILL SPEND A PIECE ON THEM.\n\nTHE CRYSTAL DOES MOST OF THE WORK. I HOLD IT VERY STILL AND TRY NOT TO SNEEZE.",
  onReanimation: "REANIMATION CRYSTAL. RYMAN HAS RAISED THE DEAD WITH THESE.\n\nI HAVE TRIED IT TWICE. ONE OF THEM IS STILL ANGRY WITH ME. THE OTHER IS STILL DEAD.",
  // Healing someone with biomedical crystal.
  mended: [
    (name) => `${name} IS MENDED. THOMAS LOOKS SURPRISED.`,
    (name) => `${name} IS MENDED. THOMAS COUNTS THEIR FINGERS.`,
    (name) => `${name} IS MENDED. 'BETTER THAN LAST TIME.'`,
    (name) => `${name} IS MENDED. 'DO NOT TELL RYMAN HOW.'`,
  ],
  // Raising someone with reanimation crystal.
  raises: (name) => [
    "THOMAS ROLLS UP HIS SLEEVES, THEN DOWN AGAIN, THEN UP.\n\n'IN FAIRNESS TO ME, MOST OF MY PATIENTS WERE DEAD BEFORE I STARTED. ALL OF THEM, NOW I THINK OF IT.'",
    `${name} RISES WITH A SUDDEN SPASM AND GASP.\n\n'OH! OH, THAT WORKED. NOBODY TELL RYMAN I SAID OH.'`,
  ],
};

// The roster screen at a hub. The lines that name the place come in two:
// one for the Village, and one for the concourse on Molunis.
export const ROSTER = {
  partySize: (n, max) => `PARTY ${n} OF ${max}`,
  inParty: 'IN THE PARTY',
  atVillage: 'AT THE VILLAGE',
  atConcourse: 'IN THE CONCOURSE',
  fallen: 'FALLEN',
  hintRaise: 'RAISE WITH REANIMATION CRYSTAL',
  hintLeave: 'LEAVE AT THE VILLAGE',
  hintLeaveConcourse: 'LEAVE IN THE CONCOURSE',
  hintTake: 'TAKE ALONG',
  hintStays: 'ASK HIM ALONG',          // over Thomas, before he will go
  back: 'JUMP TO GO BACK',
  cannotRaise: (name) => `${name} CANNOT BE RAISED BY ANY AVAILABLE MEANS.`,
  nobodyToRaise: 'THERE IS NOBODY HERE WHO CAN RAISE THEM',  // at the concourse without Thomas
  lastOne: 'SOMEONE MUST VENTURE FORTH',
  full: 'THE PARTY IS FULL',
  stays: (name) => `${name} STAYS AT THE VILLAGE`,
  staysConcourse: (name) => `${name} STAYS IN THE CONCOURSE`,
  joins: (name) => `${name} JOINS THE PARTY`,
  withOther: 'WITH THE OTHER PARTY',          // someone out with the second party during a raid
  isWithOther: (name) => `${name} IS OUT WITH THE OTHER PARTY`,
};
