# Astra Graph 1.0.1

Source from [mithil-dorle/Astra-Graph](https://github.com/mithil-dorle/Astra-Graph/tree/3930b222492e66a79f36b90be4624d7fc09571b1), commit `3930b222492e66a79f36b90be4624d7fc09571b1`. The upstream 0BSD license is in [LICENSE](LICENSE).

Safari Markdown uses the Canvas renderer and its palettes. The existing vault index supplies notes and edges, and the existing layout supplies stable positions. No Obsidian plugin runtime is loaded.

Local edits replace Obsidian's canvas and active-document globals with standard DOM APIs, remove the Obsidian file type, and add optional DOM-managed labels and single-pass link pulses. Isolated notes use a hollow marker and arrows follow the focused neighborhood. The adapter in `../astra-map.ts` configures the camera and converts the vault data into Astra Graph's format.
