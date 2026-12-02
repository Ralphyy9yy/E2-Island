# Uploading the game

Run `npm run build:upload` (requires Node.js and Python).

Upload **E2-Island-upload.zip** to the game host. It contains the production
`index.html` at the ZIP root and the matching JavaScript and CSS in `assets/`.
Keep those files together. Replace the previous upload with this entire ZIP.

`E2-Island-source.zip` contains editable source code and is for development.
It is not the playable upload.

The build uses relative asset paths so it can run inside an iframe or a nested
hosting directory. If updating an existing hosted game, reload after replacing
the upload so the new HTML and its matching assets are loaded together.
