# Throme

A side-scrolling action game in the style of the NES *Teenage Mutant Ninja Turtles* (1989), built from a GURPS tabletop campaign that ran in 2008. Side-scrolling areas are tied together by a top-down overworld map, the party is chosen from a roster of eight, and death is permanent.

It runs in a browser: plain JavaScript (ES modules) drawing to a 256x240 canvas, with no dependencies and no build step. The sound is synthesised; the art is drawn in code or rendered from 3D models.

The design (what the game is meant to be, and which parts come from the campaign) is in [docs/design/](docs/design/) and the rest of [docs/](docs/). The campaign notes themselves are not in this repository. Working on the code starts at [AGENTS.md](AGENTS.md).

## Running it

ES modules do not load from `file://`, so serve the folder. That, the tests and the text editor need Node and nothing else; Python is only for making art.

```sh
npm start
# then open http://127.0.0.1:8765/
npm start -- 8765 <this machine's address>   # to reach it from a phone on the same network
npm run text                                 # the text editor, at http://127.0.0.1:8770/
```

It tells the browser never to cache, so a plain reload always runs the current code. A plain static server may not, and can leave the browser running a mix of old and new code.
