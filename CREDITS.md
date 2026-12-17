# Credits

Every model, texture, sound and font in this project is listed here.
Add a line on the day you add an asset.

## Models

The cottage is original, generated from blocks in `src/cottage.js`.

All imported models come from [Blend Swap](https://www.blendswap.com). Most are under a Creative Commons
Attribution (CC-BY) licence. That licence permits use and changes, if the maker gets credit.
All nine pieces from Playground are under CC0, which needs no credit. We give it anyway.
Thank you to the makers.

| File in the game | Original work | Maker | Licence | What this kit changed |
| --- | --- | --- | --- | --- |
| `public/models/character.glb` | [Full Body Practice Rig for Blender](https://www.blendswap.com/blend/26941) | tay | CC-BY | Kept the body mesh and the deform bones only. Repaired the bone parents. Removed the materials |
| `public/models/mushroom.glb` | [Procedural Mushroom Material](http://www.blendswap.com/blends/view/90877) | MonkeyBC | [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Lowered the subdivision level. Replaced the procedural material with plain colours. The game paints the cap with code |
| `public/models/flowers.glb` | [Grassy Field](http://www.blendswap.com/blends/view/18419) | metalix | [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Kept the three flower meshes only. The grass in the game is new code that follows the sizes and colours of the original |
| `public/models/carousel.glb` | [Playground](http://www.blendswap.com/blends/view/91028) (Blend #91028) | Not named in the downloaded licence file | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Kept the merry-go-round only (one of nine play elements). Replaced the materials with plain colours |
| `public/models/tower.glb` | [Playground](http://www.blendswap.com/blends/view/91028) (Blend #91028) | Not named in the downloaded licence file | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Kept the play house with the slide only. Replaced the materials with plain colours |
| `public/models/seesaw.glb` | [Playground](http://www.blendswap.com/blends/view/91028) (Blend #91028) | Not named in the downloaded licence file | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Kept the seesaw only. Made the plank a separate part and turned it level. Replaced the materials with plain colours |
| `public/models/springrider.glb` | [Playground](http://www.blendswap.com/blends/view/91028) (Blend #91028) | Not named in the downloaded licence file | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Kept the spring rider only. Made the spring and the bike a separate part with its origin at the bottom of the spring. Replaced the materials with plain colours |
| `public/models/swing.glb` | [Playground](http://www.blendswap.com/blends/view/91028) (Blend #91028) | Not named in the downloaded licence file | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Kept the swing set only. Made each seat with its two bars a separate part with its origin on the top beam. Replaced the materials with plain colours |
| `public/models/bench.glb` | [Playground](http://www.blendswap.com/blends/view/91028) (Blend #91028) | Not named in the downloaded licence file | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Kept the bench only. Replaced the materials with plain colours |
| `public/models/parallelbars.glb` | [Playground](http://www.blendswap.com/blends/view/91028) (Blend #91028) | Not named in the downloaded licence file | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Kept the parallel bars only. Replaced the materials with plain colours |
| `public/models/pullupbars.glb` | [Playground](http://www.blendswap.com/blends/view/91028) (Blend #91028) | Not named in the downloaded licence file | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Kept the pull-up bars only. Replaced the materials with plain colours |
| `public/models/climbingframe.glb` | [Playground](http://www.blendswap.com/blends/view/91028) (Blend #91028) | Not named in the downloaded licence file | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Kept the climbing frame only. Replaced the materials with plain colours |

The scripts in `tools/` made these files from the original `.blend` files.
The `.blend` files are not in the repository (`.gitignore` excludes them): one is larger than 60 MB.
Download them from the links above if you want to run the scripts.

## Code

- [three.js](https://threejs.org), MIT licence
- [Vite](https://vite.dev), MIT licence
