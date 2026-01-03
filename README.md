# Tamagotchi Keeper

A small React game where the player cares for the Carer — a character obsessed with keeping their Tamagotchi alive. If the Carer is hungry, exhausted, stressed, or messy, they struggle to take care of the Tamagotchi. Keep the Carer well so they can keep the Tamagotchi happy and healthy.

## Quick Start

```bash
npm install
npm run dev
```

Open the local dev URL printed in the terminal.

## How To Play

- Use the action buttons to feed, let sleep, shower, relax, or give coffee to the Carer.
- The game runs on a 1 second tick. When the Carer is in good shape, they will automatically care for the Tamagotchi.
- Watch both status panels and the event log to see what’s happening.

## Files

- App scaffold: [src/App.jsx](src/App.jsx)
- Components: [src/components/CharacterStatus.jsx](src/components/CharacterStatus.jsx), [src/components/TamagotchiStatus.jsx](src/components/TamagotchiStatus.jsx), [src/components/ActionPanel.jsx](src/components/ActionPanel.jsx), [src/components/EventLog.jsx](src/components/EventLog.jsx)
- Game loop: [src/hooks/useGameLoop.js](src/hooks/useGameLoop.js)
- Styles: [src/App.css](src/App.css)

## Next Steps

- Add sprite art and animations to the panels.
- Expand actions and introduce items, moods, or mini-events.
- Persist state to localStorage or add a new game/continue flow.
