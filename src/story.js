// The story track: an ordered list of beats. Each beat has one objective.
// Starting a beat shows its pages of text and puts its places on the map;
// reaching its objective starts the next beat. See docs/progression.md.
//
// A beat:
//   title     heading over its pages
//   speaker   who is talking, if the pages are someone's words: 'ryman' or
//             'woman'. Their portrait goes above the text.
//   pages     the text, one string a page; a blank line splits paragraphs
//   reveals   places that appear on the map once the pages are read
//   village   where the Village is from this beat on, as [x, y] in map tiles
//             (it is a convoy, and meets the party at a new place each time)
//   startsIn  an area the party is dropped straight into when the pages end,
//             instead of onto the map
//   recruits  characters (by id) who join when the pages end: into the party
//             if it has room, otherwise to wait at the Village. Judas and
//             Burke will join this way at Molunis, which is not built yet.
//   at        the objective: an area to clear, 'village' to report to Ryman,
//             or null when there is nothing further
//   goal      the objective as shown on the map
//   reminder  what Ryman says if the party visits the Village during it
//
// What happens follows docs/plot.md. The wording, including everything Ryman
// says, is invented for the game. Parts of the plot that are not playable
// yet (Saigon's mall, the Klein and the gate) are told in text for now. The old woman
// lying about where the pages came from is from the session log.
//
// The font is upper case only and has letters, digits, and . , - ' : ! ?

export const BEATS = [
  {
    title: 'THE BOOK OF TOLOWAY',
    pages: [
      "THROME. A THOUSAND YEARS AGO ITS MASTERS SEALED THE SUN INSIDE THE NIGHTSTAR, THEN FLED THE WORLD AND LEFT THE REST BEHIND.\n\nTHE TRIBES WHO REMAIN LIVE BY STARLIGHT, AND CALL THE MACHINES THAT STILL WORK MAGIC.",
      "THE TOLOWAYS WANDER IN A CONVOY OF GRAV VEHICLES CALLED THE VILLAGE.\n\nTHEIR ELDERS SEARCH A DAMAGED BOOK FOR WORD OF THE FORGE, WHICH IS SAID TO PROVIDE A LIFE OF PLENTY.",
      "IN THE SODAM DESERT THE VILLAGE FINDS A TRIBE WILLING TO TRADE: THE REGANS. THE PARTY RIDES OUT TO THEIR CAMP IN AN OLD TRANSPORT.",
      "THE TRADING IS HALF DONE WHEN PROTOMAC RIDERS SKIM THE CAMP.\n\nTHEY KNOW JASPER'S FACE. THEY HAVE BEEN HUNTING THE VILLAGE, AND NOW THEY HAVE FOUND IT.",
    ],
    reveals: ['village', 'regan'],
    startsIn: 'regan',
    at: 'regan',
    goal: 'DRIVE THE PROTOMAC FROM THE CAMP',
    reminder: "THE REGANS ARE UNDER ATTACK, AND WE BROUGHT IT ON THEM.\n\nGO BACK AND HELP THEM.",
  },
  {
    title: 'AN OLD REGAN WOMAN',
    speaker: 'woman',
    pages: [
      "YOU. TOLOWAY. TAKE THESE BEFORE THE RIDERS COME BACK.\n\nPAGES OF YOUR BOOK. LOST A LONG TIME. I CAME BY THEM IN TRADE.",
      "TAKE THEM TO YOUR ELDERS. IF THEY HELP YOU AGAINST THE PROTOMAC, THAT IS PAYMENT ENOUGH.",
    ],
    reveals: [],
    at: 'village',
    goal: 'TAKE THE PAGES TO RYMAN',
  },
  {
    title: 'ELDER RYMAN',
    speaker: 'ryman',
    pages: [
      "THESE ARE FROM THE BOOK. WE THOUGHT THEM LOST.\n\nTHEY SPEAK OF A CITY NOT FAR FROM HERE: SAIGON.",
      "THE PROTOMAC HAVE CHASED US ACROSS THE SODAM FOR OUR MAPS. IT MAY BE THAT SAIGON IS WHAT THEY ARE REALLY AFTER.\n\nGO AND SEE.",
      "KEEP THE OLD TRANSPORT. ALAN TELLS ME IT HAS STARTED TALKING.\n\nIT CALLS ITSELF THE ORION. IT SAYS IT CAN DRIVE, AND NOTHING ELSE.",
    ],
    reveals: ['saigon', 'ruin1', 'ruin2', 'ruin5'],
    at: 'saigon',
    goal: 'EXPLORE SAIGON',
    reminder: "SAIGON IS CLOSE. FIND OUT WHAT THE PROTOMAC WANT WITH IT.\n\nAND COME BACK. ALL OF YOU.",
  },
  {
    title: 'SAIGON',
    pages: [
      "SAIGON IS A BATTLEFIELD. THE PROTOMAC CALL IT SACRED GROUND.\n\nTHE KLEIN, NEARLY WIPED OUT, HIDE IN THE SUBWAY WITH THEIR FAMILIES.",
      "AT THE HEART OF THE CITY STANDS A CUBE OF GLASS THAT HEALS ITSELF, AND INSIDE IT A GATE.\n\nATLAS AND JASPER SMASH THEIR WAY IN. THE GLASS GROWS BACK BEHIND THEM.",
      "THE PARTY STRIKES A DEAL WITH THE PROTOMAC SHAMAN, SARI ZAI: THE TOLOWAYS' TICKET, IN EXCHANGE FOR THE KLEIN GOING FREE.",
      "THE TICKET IS NOT THE PARTY'S TO GIVE. THE ELDERS HOLD IT.\n\nTHE VILLAGE HAS MOVED ON TO THE RENDEZVOUS. RYMAN WILL WANT TO HEAR ALL OF THIS.",
    ],
    reveals: [],
    village: [17, 48],
    at: 'village',
    goal: 'REPORT TO RYMAN AT THE VILLAGE',
  },
  {
    title: 'ELDER RYMAN',
    speaker: 'ryman',
    pages: [
      "SO THE CUBE HOLDS A JAUNT GATE, AND OUR TICKET WOULD OPEN IT.\n\nTHE ELDERS HAVE KEPT THAT TICKET FOR GENERATIONS WITHOUT KNOWING WHAT IT WAS FOR.",
      "A GATE GOES SOMEWHERE. UNTIL WE KNOW WHERE, I CANNOT SAY WHAT WE WOULD BE HANDING THE PROTOMAC. NOT EVEN FOR THE KLEIN.",
      "THE SCAPERS WILL KNOW. THEY DREAM IN A HIGHER PLACE, AND REMEMBER WHAT THE REST OF US HAVE LOST.\n\nTHE BOOK NAMES THEIR FORTRESS: CISGUARD, FAR TO THE NORTH. GO AND ASK THEM.",
      "THE LAND BETWEEN IS BURNING. FLASHFIRES CROSS IT IN WAVES.\n\nWATCH THE GROUND. IT GLOWS BEFORE IT LIGHTS. WAIT FOR THE GAP, AND GO SLOWLY.",
    ],
    reveals: ['cisguard', 'ruin3', 'ruin4', 'ruin6'],
    at: 'cisguard',
    goal: 'ASK THE SCAPERS AT CISGUARD',
    reminder: "CISGUARD LIES FAR TO THE NORTH, PAST THE BURNING LAND. CROSS IT SLOWLY.\n\nTHE SCAPERS WILL NOT WELCOME YOU. ASK THEM ANYWAY.",
  },
  {
    title: 'CISGUARD',
    pages: [
      "THE SCAPERS LIE DREAMING IN THEIR PODS WHILE SILVER MACHINES GUARD THE WALLS.\n\nINSIDE, JASPER REMEMBERS THE PLACE. HANS TOLOWAY CAME HERE ONCE, AND JASPER CARRIES HIS MEMORIES.",
      "THE RESIDENT GIVES UP HER ANSWERS.\n\nTHE TICKET WORKS ON ANY GATE. THE SAIGON GATE LEADS TO ONE PLACE ONLY: MOLUNIS, A LOST CITY IMMEASURABLY FAR AWAY.",
      "OUTSIDE, A MAN IN RED ROBES IS WAITING. HE CAN CURE THE SICKNESS THE PARTY CARRIES OUT OF CISGUARD.\n\nHIS PRICE IS A DAY'S HEAD START THROUGH THE GATE.",
      "THE SCAPERS HAVE LET THE ORION GO. IT IS WAITING AT THE GATE.\n\nTHE VILLAGE IS AT THE NEXT RENDEZVOUS, BACK ACROSS THE BURNING LAND. RYMAN MUST HEAR THIS.",
    ],
    reveals: [],
    village: [45, 48],
    at: 'village',
    goal: 'REPORT TO RYMAN AT THE VILLAGE',
  },
  {
    title: 'ELDER RYMAN',
    speaker: 'ryman',
    pages: [
      "MOLUNIS. THE BOOK SPEAKS OF IT.\n\nITS PEOPLE CARRIED THE HOPES AND DREAMS OF THE PEOPLE, BUT DELIVERED A TERRIBLE FATE.",
      "THE ELDERS HAVE ARGUED IT THROUGH. JENKINS SAYS IT IS NOT WORTH THE RISK. FARRADAY DOES NOT TRUST THE GATES. YEOMAN WOULD SETTLE THE FAR SIDE.",
      "IT IS DECIDED. THE PROTOMAC WILL HAVE THEIR TICKET, AND THE KLEIN WILL GO FREE. BUT YOU WILL SEE THE FAR SIDE OF THAT GATE BEFORE THEY DO.",
      "TAKE THIS WITH YOU: A VIAL OF SCHEMATIC CRYSTAL, AS OLD AS THE BOOK.\n\nKEEP IT SAFE.",
    ],
    reveals: [],
    at: null, // the end of what is built
    goal: 'TO BE CONTINUED',
    reminder: "THE GATE IS WAITING IN SAIGON.\n\nTHAT PART OF THE STORY IS NOT BUILT YET.",
  },
];

// Found in ruins: optional characters who join when rescued. Shown when the
// party reaches them. The situations are Doug's; the words are invented.
// Malloc's backstory (waking on an operating table with a serial number and
// no memory, the protoplasm, the rhyming) is from his backstory document.
export const RESCUES = {
  malloc: {
    title: 'MALLOC',
    pages: [
      "A MAN IS STUCK IN THE WALL. HALF OF HIM, ANYWAY. THE OTHER HALF IS INSIDE THE STONE, AND HIS SKIN RIPPLES WHERE THE TWO MEET.\n\nHE HAS BEEN THERE SOME TIME. HE IS NOT HAPPY ABOUT IT.",
      "IT TAKES THE WHOLE PARTY, PULLING AND PRYING, BEFORE THE WALL LETS GO OF HIM AND HE SPILLS OUT ONTO THE STREET.\n\nTHERE IS A NUMBER ON HIS ARM: M-A110C.",
      "'MALLOC. THE NAME ON THE ARM, NOT THE NAME I WAS BORN WITH. I DO NOT REMEMBER THAT ONE.\n\nYOU PULLED ME OUT OF A HOLE IN THE STONE. I WILL WALK WITH YOU A WHILE, IF YOU WILL HAVE ME ALONG.'",
    ],
  },
  thomas: {
    title: 'THOMAS ZACKARY',
    pages: [
      "THE LAST OF THE PROTOMAC FALLS, AND THE SHOOTING STOPS.\n\nFROM BEHIND A CONTAINER IN THE WAREHOUSE A THIN MAN IN A LONG COAT STANDS UP, SHOTGUN FIRST.",
      "'THOMAS ZACKARY. THEY HAD ME IN HERE TWO DAYS. ONE MORE AND THEY WOULD NOT HAVE NEEDED THEIR RIFLES.\n\nI OWE YOU MY LIFE. I DO NOT LIKE OWING. I WILL RIDE WITH YOU UNTIL THE DEBT IS PAID.'",
    ],
  },
};

// Shown when the Orion reaches the shut-down line on the way to Cisguard.
// The Scapers sensing the Orion and disabling it is from session log 2.1.
export const LINE_PAGES = [
  "THE ORION SLOWS, SETTLES ONTO THE SAND, AND GOES DARK.\n\nSOMETHING AHEAD HAS REACHED OUT AND SWITCHED IT OFF. THE SCAPERS KNOW THE PARTY IS COMING.",
  "CISGUARD IS STILL A LONG WAY NORTH, AND THERE IS ONLY THE OLD ROAD.\n\nTHE PARTY WALKS.",
];

export class Story {
  constructor() {
    this.index = 0;
  }

  get beat() {
    return BEATS[this.index];
  }

  // The party reached a place: cleared an area, or spoke to Ryman at the
  // Village. If that was the objective, move on and return the new beat;
  // otherwise return null.
  reached(place) {
    if (this.beat.at !== place || this.index === BEATS.length - 1) return null;
    this.index++;
    return this.beat;
  }
}
