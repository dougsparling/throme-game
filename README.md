![THROME in block letters, each filled with one of the game's places](docs/images/title.png)

A side-scrolling action game, mashing up several nostalgic games:

* NES *Teenage Mutant Ninja Turtles* (1989)
* A [GURPS](https://en.wikipedia.org/wiki/GURPS) tabletop campaign, set in the titular world of Throme
* Final Fantasy, for general aesthetics, the title theme, and the whole "gather crystals to save the world" thing

It is hosted here: https://throme.cyberdeck.dev

It started as an idle experiment of: what would happen if I told Claude to make a game using some old campaign notes, and then turned into, well, lets just finish the whole story and tie up loose threads.

## Running it

A simple dev server hosts the game with caching disabled for ease of iteration. That, the tests and the text editor need Node.js and nothing else.

```sh
npm start                                    # then open http://127.0.0.1:8765/
npm start -- 8765 <this machine's address>   # to reach it from a phone on the same network
npm run text                                 # the text editor, at http://127.0.0.1:8770/
```

It tells the browser never to cache, so a plain reload always runs the current code. A plain static server may not, and can leave the browser running a mix of old and new code.

# Credits

The art, music, sounds, and code are all Claude. Even the docs, which were produced by ingesting the campaign notes and organizing into areas, enemies, powers, etc. Character appearance and abilities come from parsing everybody's [GCS](https://gurpscharactersheet.com/) files.

The text and dialogue, playtesting, balance, creative decisions, and plot beyond where the campaign ended are maybe 95% human-made.

The people and most of the creatures started as pictures from Krea 2, which Hunyuan3D turned into 3D models to render the sprites from.

# License

The code is [MIT](LICENSE). The words, story, characters, art and music are [CC BY-NC-SA 4.0](LICENSE-CC-BY-NC-SA-4.0.txt): share and change them, with credit and the same license, but don't sell them. [NOTICE.md](NOTICE.md) says exactly what is under which, with the terms on the AI-made art and the GURPS® trademark.
