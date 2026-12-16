# 3D models: what they are and where to get them for free

## What is inside a 3D model

A model is not one thing. It is up to five things packed together.

| Part | What it is | Think of it as |
| --- | --- | --- |
| **Mesh** | Points in space ("vertices") joined into triangles | A paper craft figure made of flat pieces |
| **Material** | How the surface reacts to light: colour, shiny or rough, glowing | The paint and the finish |
| **Texture** | A flat picture wrapped around the mesh. The wrapping plan is the "UV map" | Wrapping paper around a present |
| **Rig** | A skeleton of "bones" inside the mesh. Each vertex follows the bones near it ("skinning") | A puppet with wires |
| **Animation** | A recording of how the bones move over time ("clip") | A dance that the puppet has learned |

A rock has only a mesh and a material. A walking character needs all five.
This is why a character is many times more work than a rock.

The character in this kit has a mesh and a rig, but **no animation**. The walk is made by code
in `src/character.js`, which turns the bones a little on every frame.

## Triangles: the price of a model

The number of triangles (also "polygons", "tris" or "faces") tells you how heavy a model is.

| Model | Good triangle count for this game |
| --- | --- |
| Small prop (mushroom, rock, flower) | 100 to 3 000 |
| Large prop (tree, house) | 1 000 to 10 000 |
| Character | 5 000 to 30 000 |
| Everything on screen together | Stay below about 1 000 000 |

Models made for films and still pictures can have millions of triangles **each**. They look
great on the website and make your game crawl. Look for the words **"low poly"** and **"game ready"**.

Also look at the file size. A good game model is usually below 5 MB. Textures are the usual
reason for big files. 1024 × 1024 pixels is enough for most things here.

## File formats

| Format | Use it? | Notes |
| --- | --- | --- |
| **`.glb`** (binary glTF) | **Yes. This is what the game loads** | One file with mesh, materials, textures, rig and animation. Made for the web |
| `.gltf` | Yes | The same as `.glb`, but in several files. Keep the files together |
| `.blend` | Source only | The Blender work file. The game cannot load it. Export it to `.glb` |
| `.fbx` | Convert | Common in Unity and Unreal. Open it in Blender and export `.glb` |
| `.obj` | Convert | Old and simple. Mesh only: no rig, no animation |

**The rule: `.blend` is the workshop, `.glb` is the product.** Keep both. Edit the `.blend`, export
again, and never edit the `.glb` by hand.

## Where to get free models

Start at the top of the list. The first three are the best for this kit: low poly, game ready,
and free of licence trouble.

| Site | What you get | Licence | Account |
| --- | --- | --- | --- |
| [Kenney](https://kenney.nl/assets) | Big packs in one style: nature, buildings, characters, vehicles | CC0 | No |
| [Quaternius](https://quaternius.com) | Low-poly packs. Many characters and animals **with animations** | CC0 | No |
| [Poly Pizza](https://poly.pizza) | Thousands of single low-poly models. Search by word | CC0 or CC-BY (shown per model) | No |
| [Poly Haven](https://polyhaven.com/models) | Realistic models, textures and skies. Heavy: check the triangle count | CC0 | No |
| [ambientCG](https://ambientcg.com) | Textures and materials | CC0 | No |
| [Blend Swap](https://www.blendswap.com) | `.blend` files of every kind. The models in this kit come from here. Often heavy: export with care | CC0 or CC-BY (shown per file) | Yes. Ask an adult |
| [OpenGameArt](https://opengameart.org) | Models, sounds and music from many makers. Quality differs | Differs per item | No |
| [Sketchfab](https://sketchfab.com) | Very large. Turn on the "Downloadable" filter | Differs per model | Yes. Ask an adult |
| [Mixamo](https://www.mixamo.com) | Characters and hundreds of animations (FBX) | Free to use in your game. Do not share the raw files | Yes. Ask an adult |
| [BlenderKit](https://www.blenderkit.com) | Models and materials from inside Blender | Free part is royalty free or CC0 | Yes. Ask an adult |

Licences can change. Always read the licence on the page of the model that you download.

**Do not use** sites that offer models taken out of commercial games (characters from famous
games, for example). The people who uploaded them do not own them. "Free to download" is not
the same as "allowed to use".

## Licences in one minute

A licence is the maker's rules for their work. No licence shown means **you may not use it**.

| Licence | Meaning | OK for your game? |
| --- | --- | --- |
| **CC0** / public domain | Do what you want. Credit is kind but not required | Yes |
| **CC-BY** | Use it, but name the maker | Yes, with a line in `CREDITS.md` |
| **CC-BY-SA** | Name the maker, and share your changed version under the same rule | Yes, with care |
| **CC-BY-NC** | Not for anything that earns money | Avoid. It blocks you later |
| "Personal use only", "Editorial" | Not for a game that you share | No |

Write every model into [CREDITS.md](../CREDITS.md) on the day you add it: name, maker, link, licence.
A week later you will not remember where it came from.

## Check a model before you add it

1. **Licence**: is it in the "Yes" rows above?
2. **Look at it**: drop the file on [gltf-viewer.donmccurdy.com](https://gltf-viewer.donmccurdy.com).
   Nothing is uploaded. It runs in your browser.
3. **Weigh it**: open it on [gltf.report](https://gltf.report) to see triangles, textures and size.
4. **Style**: does it fit next to your other models? Ten models from one Kenney pack look
   better than ten beautiful models in ten styles.

## Add a model to the game

1. Put the file in `public/models/`, for example `public/models/tree.glb`.
2. Load it with `GLTFLoader`. `src/flowers.js` and `src/mushrooms.js` show how.
3. Fix the size. In this game 1 unit is 1 metre, and the character is about 1.7 m tall.
   Models come in every size. Measure the model with `Box3` and scale it, as `mushrooms.js` does.
4. Fix the position. The lowest point of the model must be at y = 0, or it floats or sinks.
5. Turn on shadows: `mesh.castShadow = true`.
6. Add a line to `CREDITS.md`.

## From Blender to the game

Blender is free: [blender.org](https://www.blender.org). Export with
**File → Export → glTF 2.0** and pick the format **glTF Binary (.glb)**.

Blender can do much more than glTF can hold. This kit has four real examples.
Each script in `tools/` works around one of them.

| Blender feature | What happens on export | Example in this kit |
| --- | --- | --- |
| Procedural materials (node trees with noise and so on) | Lost. Only simple colour, roughness and image textures survive | The mushroom cap. `tools/export_mushroom.py` replaces it with plain colours, and `src/mushrooms.js` paints the cap again with code |
| Hair and particles | Lost | The grass. The game draws its own blades in `src/grass.js` |
| Modifiers (Subdivision and others) | Applied only if you tick "Apply Modifiers". Subdivision can make the triangle count explode | The mushroom cap had about 170 000 faces at render level. The export script lowers it to about 2 700 |
| Control rigs (Rigify) | The export contains hundreds of helper bones and a broken bone order | `tools/export_character.py` keeps only the "DEF" bones and repairs their parents |
| Z is up in Blender | glTF has Y up. The exporter converts if "+Y Up" is on (the default) | All three scripts |
| Object scale and rotation | Wrong size or direction in the game if you did not apply them (Ctrl+A → All Transforms) | The mushroom script applies them |
| Many objects joined into one mesh | You get all of them, or you must cut out the one you want | The playground file has nine play elements in one mesh. `tools/export_playground.py` keeps only the loose parts inside one element's box. Add a box to `PIECES` to export another element. `MOVING` splits off the parts that move (the seesaw plank, the spring rider body, the two swing seats) |

The scripts run Blender without its window. On a Mac:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b MushroomShader.blend --python tools/export_mushroom.py
```

On Windows and Linux, replace the first part with the path to your Blender program.
The source `.blend` files are large and are not in the repository. [CREDITS.md](../CREDITS.md) has
the download links. The scripts are also useful to read: they show the method for your own models.

## Make your own

You do not need Blender skills to start. Good first steps:

- **Build from shapes in code.** A tree is a cylinder and a cone. Three.js has `CylinderGeometry`,
  `ConeGeometry`, `SphereGeometry` and `BoxGeometry`. No file, no licence, tiny size.
- **Change a CC0 model.** Open a Kenney model in Blender, change the colours and proportions, export.
- **Learn Blender with a low-poly tutorial.** Low poly is a style, not a shortcut. It also runs fast.
