# EPOCHS: Castle to Cosmos

**▶ Play it now: https://mrober01.github.io/Epochs/** (phone or PC, nothing to install)

**📲 Install it as an app (phone):** open the link and tap **Install app** on the title screen (or browser menu → *Add to Home Screen*). It opens full-screen, plays offline and updates itself.

**⬇ Download the game file (offline copy):** [Epochs.html](https://github.com/mrober01/Epochs/releases/latest/download/Epochs.html). One file, about 1 MB. Open it in any modern browser.

<p align="center"><img src="docs/img/phone.jpg" width="720" alt="EPOCHS on a phone held sideways: an army is selected, with order buttons, Unselect and the troop bar below"></p>

| | |
|---|---|
| ![Soldiers from many ages up close](docs/img/people.jpg) | ![Hero units](docs/img/heroes.jpg) |
| ![An Atomic Age city](docs/img/city.jpg) | ![A Singularity Age base in the snow](docs/img/future.jpg) |
| ![A Castle Age town with a mill, a farm, a hospital and a bank](docs/img/town.jpg) | ![Smash!: a giant dinosaur in a snowy town](docs/img/smash.jpg) |
| ![Last Stand: holding the town against a boss wave](docs/img/stand.jpg) | ![A lamplit town at night with fireworks](docs/img/night.jpg) |

A real-time strategy game that runs from mud huts to motherships. Free, no account, no ads.

## Pick a game
| | Time | What it is |
|---|---|---|
| 🎲 **Surprise me** | One tap | Something quick starts right away |
| 💥 **Smash!** | 90 seconds | Knock a city down with meteors, tornadoes and a giant dinosaur. You can't lose |
| 🦖 **Dino Stomp** | 90 seconds | Build a city (era, size, land, time of day), then be the dinosaur that flattens it |
| 🤔 **Who Would Win?** | 1 min | 100 knights or 3 tanks? Pick two armies or one of 36 ready-made fights, guess, and watch |
| ⚡ **Blitz** | 5 min | A whole war. You start with a town and an army; knocking down buildings scores the most |
| 🌋 **Chaos** | 5 min | Blitz with something wild every 25 seconds: tornadoes, meteors, a dinosaur, or a gift |
| 🥊 **Battle Arena** | 5 min | No base. Buy an army, press Fight, best of five |
| 🏯 **Last Stand** | 12 min | Hold your town through 12 waves and their bosses. Pick a bonus after each one |
| 📅 **Daily Challenge** | Varies | A Last Stand with a twist and a Smash! city, new every day and the same for everyone |
| ⚔️ **Quick Battle** | 20 min | Your base builds itself while you pick technology and army |
| 📖 **Story** | Short missions | Five missions from the Dark Age to Mars, plus the lesson and First Battle |
| 🏙️ **City Builder** | Relaxed | No enemies. Keep people happy and grow a megacity |
| 😈 **God Mode** | Just for fun | Control any army and throw meteors |
| 🏛️ **Civilization** | Long | The full strategy game, through eight ages: Dark, Castle, Gunpowder, Industrial, Atomic, Digital, Fusion, Singularity |

## How to play
**New to this kind of game?** Tap **Yes, show me** on the title screen. A pointing hand teaches you in one minute, and you get a few big buttons with words on them. An easy First Battle comes next. Later, turn off **Simple controls** in Settings to get every button.

**Not sure what to do next?** Press the green button. It suggests a good move and does it for you.

### Move your troops
1. **Drag them.** Put your finger on a soldier, pull, and let go where they should go. The soldiers around them come too. Let go on an enemy to attack.
2. **Or use the troop bar** at the bottom. Tap **All**, **Foot**, **Shooters** or another button to select them, then tap the ground, an enemy or a tower. You can also drag the button onto the map, even when the troops are off screen.
3. **Or tap an empty place first** and choose **Send army here**, **Build here** or **Scout here**.

Wrong move? Press **↩ Undo**. Lost your place? **⬅ Back** returns to where you were looking.

### Unselect
- On a phone, troops you drag are unselected by themselves once they are on their way.
- Press **✕ Unselect**, or tap their lit button in the troop bar again.
- With a mouse, click empty ground or press Esc.

### Controls
| | Touch | Mouse and keyboard |
|---|---|---|
| Move the map | Drag the ground | Right-drag or WASD |
| Zoom / rotate | Pinch / twist | Wheel / Q and E |
| Select | Tap; double-tap for all of a type | Click; double-click |
| Select a group | Hold, then drag; or ⬚, then drag | Left-drag |
| Send troops | Drag them, or tap the place | Right-click, or drag selected troops |
| Unselect | ✕ Unselect | Click empty ground, or Esc |
| Undo / back | ↩ / ⬅ buttons | Z / B |
| Pause / speed | Buttons at the top | Space / + and − |
| What does this do? | Hold a card | Hover |

### Win your first real match
1. Tap your Town Center and keep training villagers. Send them to berries and trees.
2. Build Houses before you run out of room, then a Barracks.
3. Train soldiers and keep some at home. **🚨 Defend** appears when you are attacked, and one tap sends everyone.
4. Press ⏫ to reach the next age when you can afford it.
5. Too much to do? 🤖 **Autopilot** takes over any job you give it.

If you lose, the game tells you what went wrong and one thing to try. The full guide is in the game: ☰ → *How to play*.

### Good to know
- **What beats what:** spears beat cavalry, rockets beat tanks and aircraft, bombers beat buildings, SAM sites beat bombers.
- **Fire** keeps burning and is best against soldiers. **Lightning** jumps between enemies standing close together and is best against machines.
- **Industries:** mills help nearby farms, sawmills help wood, refineries help oil, steelworks build tanks faster, banks pay interest and hospitals heal.
- **Power:** from the Industrial Age, some buildings need ⚡. Keep nuclear plants away from the front: they explode.
- **Towers:** send foot soldiers inside towers, castles and Town Centers. They are safe there and shoot from it.
- **Supply crates:** tap the beam of light and someone fetches the prize.

## What's inside
- **58 units, 49 buildings:** knights, trebuchets, muskets, flamethrowers, tanks, jets, robot wolves, mechs, motherships, and three heroes with special abilities.
- **Superweapons:** nuclear missiles, EMP, orbital laser, black holes.
- **A living world:** lamplit nights, windmills, ruins, sheep, hens, balloons, butterflies, dolphins and fireworks.
- **Time control:** pause, up to 16× speed, or skip ahead until something happens.
- **Your rules:** maps, worlds (even Mars), rivals, teams, pace, time limit, weather, graphics quality, sandbox cheats.
- **Share a match:** menu → *Share this map* makes a link that starts the same world with the same rivals.

## Development
Plain JavaScript and Three.js. Run from source with `python3 serve.py`. Pack the single file with `npm install && npm run build`. Rules tests: `npm test`.

MIT License.
