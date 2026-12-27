# Space-filling shapes

Open `index.html` in a browser (no install, no server, works offline).

- `geom.js`: the 17 entries, built from coordinates and lattices.
- `viewer.js`: WebGL viewer, the shaders in each shape's menu (`SHADERS`), and the side panel of counts and face angles, with a selector drawn from real cross-sections (`cut` in `geom.js`).
- `surf.js`: the three minimal disks of Finch's paper (arXiv:2610.22013), from the Weierstrass formula.
- `stamp.py`: run after changing a script, so browsers fetch the new one.
- `check.js`: `node check.js` tests every tiling for gaps, overlaps, matching faces and volumes,
  at several proportions along X, Y and Z.

To add a shape, add an entry to `TILINGS` in `geom.js` (a lattice basis and the cells in one repeating unit), then run the check.
