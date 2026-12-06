# What your idea really takes

Every game feature has a real name and a catch. This page lists the common ones for this project.
Kids: read it to see what you are asking for. AI helpers: read it before you answer.

Sizes: **S** = minutes. **M** = one session. **L** = many sessions. **XL** = too big for now.

## First, three ideas that explain almost everything

**1. The frame budget.** The game draws a new picture 60 times per second. That leaves about
16 milliseconds for each picture. Everything you add spends some of that time. When you spend
too much, the game stutters. All game development is a fight for these 16 milliseconds.

**2. Triangles and draw calls.** Every 3D model is made of triangles. The graphics card draws
millions of them easily, but it is slow to *start* drawing. Each separate object is one
"draw call". 500 separate trees are slow. 500 copies of one tree drawn in one call
("instancing") are fast. `src/grass.js` draws 120 000 blades in two draw calls.

**3. Open worlds are a magic trick.** No game keeps the whole world in memory. It shows only
what is near the player, and hides the edge with fog or hills. This project does the same:
the ground and grass follow you, and fog hides where they end.

## The world

| You ask for | Real name | The catch here | Size |
| --- | --- | --- | --- |
| A bigger world | Streaming, chunks | The world is already endless. It is only empty. The real request is "more things to find" | — |
| See further | Draw distance | Fog ends at 24 m because the grass ends at 14 m. Push the fog back and you see the bare edge. You must draw more grass (slower) or add far scenery | S to try, M to do well |
| Hills and mountains | Heightmap terrain | Everything assumes flat ground at y = 0: character, grass, flowers, mushrooms, shadow. Each one must ask "how high is the ground here?" The character already can: see `floorAt()` in `src/carousel.js` and `src/tower.js` | L |
| Trees, rocks, houses | Props, instancing | Easy to place a few. For many, use instancing and place them by hash, like the mushrooms. They are not solid until you add collision | M |
| Things you cannot walk through | Collision detection | Only the play elements are solid now: a circle (`update()` in `src/carousel.js`) and rectangles with heights for floors, ramps and walls (`SURFACES` in `src/tower.js`). More of these is Medium. Turned shapes, round shapes and a body instead of one point need a physics library such as Rapier, and the movement code must change (L) | M to L |
| Water | Shaders, transparency | A flat blue plane is S. Waves and reflections are a shader project. Swimming is new movement code and new poses | S to L |
| Day and night | Lighting | Change the sun colour, sky colour and fog colour over time. The fog colour must always match the sky, or the edge shows | M |
| Weather | Particles | Rain is thousands of small things: use instancing. It must follow the player like the grass does | M |
| A map that I design | Level data, editor | Now the world comes from maths (a hash). A designed map needs saved data and a way to edit it. Different approach | L |
| Build and break blocks | Voxel engine | That is a different kind of engine. The world is stored as blocks and meshes are rebuilt when they change. It replaces most of this project | XL |
| Walk very far | Floating-point precision | After many kilometres, numbers lose precision and things start to shake. The fix is to move the world back to zero ("floating origin") | M when it appears |

## Characters and creatures

| You ask for | Real name | The catch here | Size |
| --- | --- | --- | --- |
| Change the walk or jump | Tuning | Open the Gait panel in the game and move the sliders. No code needed | S |
| A different player model | Rigging, skinning | `character.js` moves bones by name (`DEF-thigh.L`). Another model has other bone names and proportions. Models with ready animations (Quaternius, Mixamo) need `AnimationMixer` code in place of the walk code | L |
| Colour or clothes | Materials, textures | One colour is S. The model has no texture map (no "UVs" were exported), so painted clothes need a new export from Blender | S to M |
| Animals or NPCs that walk around | AI, state machine | Each one needs a model, animation and a small brain ("wander", "follow", "run away"). Start with one that slides around without animation | M each |
| Enemies and fighting | Combat, hit detection, health | Needs collision, health, attack animation, enemy brain, and what happens when you lose. Five features, not one | L |
| Talk to characters | Dialogue system, UI | The text box is HTML over the game. Simple lines are M. Choices and quests need a data format | M to L |
| Ride a horse or drive a car | Vehicle controller | New movement code, new camera behaviour, and a way to get on and off | L |
| Find a path around things | Pathfinding, navmesh | Only needed after there are solid things. Not before | L |

## Game rules

| You ask for | Real name | The catch here | Size |
| --- | --- | --- | --- |
| Keep my score after reload | Save game, `localStorage` | The collected mushrooms are a `Set` in memory. Save it and load it. Saves stay on one browser on one computer | S |
| More things to collect | Collectibles | Copy the pattern of `mushrooms.js`. You need a model for each (see [MODELS.md](MODELS.md)) | M |
| Inventory | UI, game state | The data is easy. The screen for it (HTML and CSS) is most of the work | M |
| Quests | Quest system | "Collect 10 mushrooms" is S. A general quest system is L. Build three fixed quests before you build a system | S to L |
| Sound and music | Web Audio | Browsers block sound until the player presses a key or clicks. Sounds have licences too | S to M |
| Play on a phone | Touch controls, performance | Needs on-screen controls. Phones are much slower: the grass count must go down | M |
| Play with friends | Multiplayer, netcode | Needs a server that runs all the time, sends every position many times per second, and deals with lag and cheats. It changes almost every file | XL |
| Put my game online | Static hosting | `npm run build` makes a folder that any static host can serve (GitHub Pages, itch.io). Needs an account, so ask an adult | M |

## Looks

| You ask for | Real name | The catch here | Size |
| --- | --- | --- | --- |
| Realistic graphics | PBR, post-processing | Realistic look comes from artists and heavy models, not from one setting. A clear cartoon style looks better and runs faster | — |
| Better shadows | Shadow maps | The shadow is a picture taken from the sun, 2048 pixels wide, covering 16 m around you. A larger area makes it blurry. A sharper one is slower | S to M |
| Glow, blur, colour effects | Post-processing | Three.js has `EffectComposer`. Each effect draws the whole screen again | M |
| Model looks wrong after export | Export pipeline | Blender features such as procedural materials, hair and modifiers do not survive export. See [MODELS.md](MODELS.md) | M |

## How to make any big idea small

1. Say what the player **does** and **sees**, in one sentence.
2. Remove everything that is not needed to try it once.
3. Fake the rest. A box can stand in for a dragon for a week.
4. Build it, play it, and only then decide if it deserves more work.

Most features that sound amazing are not fun on the first try. It is better to find out in one hour than in one month.
