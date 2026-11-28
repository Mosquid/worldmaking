# Credits

Every model, texture, sound and font in this project is listed here.
Add a line on the day you add an asset.

## Models

All three models come from [Blend Swap](https://www.blendswap.com) under a Creative Commons
Attribution (CC-BY) licence. That licence permits use and changes, if the maker gets credit.
Thank you to the makers.

| File in the game | Original work | Maker | Licence | What this kit changed |
| --- | --- | --- | --- | --- |
| `public/models/character.glb` | [Full Body Practice Rig for Blender](https://www.blendswap.com/blend/26941) | tay | CC-BY | Kept the body mesh and the deform bones only. Repaired the bone parents. Removed the materials |
| `public/models/mushroom.glb` | [Procedural Mushroom Material](http://www.blendswap.com/blends/view/90877) | MonkeyBC | [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Lowered the subdivision level. Replaced the procedural material with plain colours. The game paints the cap with code |
| `public/models/flowers.glb` | [Grassy Field](http://www.blendswap.com/blends/view/18419) | metalix | [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Kept the three flower meshes only. The grass in the game is new code that follows the sizes and colours of the original |

The scripts in `tools/` made these files from the original `.blend` files.
The `.blend` files are not in the repository (`.gitignore` excludes them): one is larger than 60 MB.
Download them from the links above if you want to run the scripts.

## Code

- [three.js](https://threejs.org), MIT licence
- [Vite](https://vite.dev), MIT licence
