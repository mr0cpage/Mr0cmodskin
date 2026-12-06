# MR0C Skin Studio — Handoff

Project: a Vercel-deployable browser-based skin editor for the Ranked Surfers Skin Paint workflow.

## Requirements
- Mobile-friendly interface, especially Android.
- 3D character preview with orbit and zoom controls.
- Load the Skin Paint mesh JSON from the official game release, with an option to upload a local mesh.json if browser access is blocked.
- 512×512 texture workflow: upload PNG/JPG/WebP, paint, erase, choose color and brush size, undo/redo, and export PNG.
- Show/hide UV layout and download a UV template.
- Clearly distinguish previewing a texture on the Skin Paint mesh from applying it in-game. Actual application should use the game's official Skin Paint UI; do not claim unsupported automatic game upload.

## Known mesh data
- Mesh URL: https://rankedsurfers.com/game/releases/b0a355f0d170feb02745/skin-paint/mesh.json
- Skin Paint JavaScript: https://rankedsurfers.com/game/releases/b0a355f0d170feb02745/skin-paint.js
- Mesh metadata identifies a Ranked Surfers runner model based on Kenney characterMedium (CC0), arms lowered.
- Arrays: pos (1029 vertices), uv (1029 UV pairs), idx (1604 triangles), reg (1604 triangle region IDs).
- Texture size: 512×512.

## Deployment
This is intended as a static site deployable on Vercel. Keep the existing unrelated repository mr0cpage/Mr0cpagevercel untouched.

## Next steps
Implement and test index.html, style.css, and app.js; verify mobile layout, texture painting, UV mapping, and 3D rendering; then document deployment and limitations in README.md.
