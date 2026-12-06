# A Link to the Past — Step Adventure

A fresh Godot 4 project for a step-powered, chapter-based adventure based on the SNES (1991) edition of *The Legend of Zelda: A Link to the Past*.

## Current foundation

- Godot 4 project structure, designed for a 2D pixel-art experience.
- Main screen with the five agreed sections: Map, Items, Main Quests, Side Quests, and Dialogues.
- Data-driven content registry, ready for verified map locations, quest chains, items, side quests, and dialogue.
- Persistent game-state model.
- Adaptive step requirement engine:
  - recalculates once per local game day, not on every sync;
  - uses a rolling seven-day activity average;
  - changes only future quest requirements;
  - clamps daily changes and minimum/maximum requirements.
- A placeholder map presentation. No copyrighted game assets are bundled.

## Important content note

The project does not include Nintendo ROM data, extracted sprites, screenshots, music, maps, or dialogue text. Original screenshots or other copyrighted material must only be added where the project owner has the necessary rights or permission. Until then, the project uses neutral placeholders and original UI.

## Run locally

1. Install Godot 4.3 or newer.
2. Open this folder in Godot using `project.godot`.
3. Run `Main.tscn`.

The current repository is the clean foundation only. The complete verified 100% campaign, map data, authentic item catalogue, dialogue sequence, Android step-source integration, and Android export are subsequent implementation stages.
