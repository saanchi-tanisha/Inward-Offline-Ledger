# Inward

A private study ledger that keeps an honest record of where my time goes. I state what I'm doing,and the app shows me where my time went and how productive I stayed for the day, helping me plan my other days better..

**[Play it here](https://saanchi-tanisha.github.io/Inward-Offline-Ledger/)

![Today page](https://github.com/user-attachments/assets/9ce8ee40-9926-4faf-882f-a5727a82183f)
)

## What is it?

Most study apps try to control you. Inward doesn't. I wanted something that helps me see my own habits, so I can decide for myself what to change.

I log every block as offline or screen time. Offline is a book, notes, a walk, or anything away from a device. Screen is anything on a device. Then the app shows me the balance, my streak, and how often I kept my word.

## Why I made it

I kept noticing that I didn't know where my time went. A "quick check" on my phone would turn into an hour, and I never saw the time I spent reading. 
Through this app, I can track where exactly my time goes each day, pushing me to do better the next. 
The streaks it helps me maintain and drives me to break my own record everyday as it records my screentime and day to day activity propels me to honestly view my routine from a different perspective urging me to work harder.

## Features

- **Start a block:** name it, pick offline or screen, set a planned time, and start the clock
- **Check-ins:** every 20 minutes during screen time, it asks if I'm still on my plan instead of drifting away doing something other than my task. A pomodoro mechanism to give myself a short break just incase.
- **Weekly page:** a day-by-day chart, progress bars, and a penguin that walks to a cabin, meaning I achieved my goal.
- **The Long Walk:** when I reach my weekly offline goal, the penguin gets to the cabin and a letter written unlocks( gives advice or ideas I can implement for the next week).
- **Streak:** a dot for each day I hit my minimum, with one missed day a week forgiven
- **Goals:** small things I want to do.
- **Honours:** ten badges and a six-month heatmap
- **Three rooms:** walnut, forest, and oxblood, plus calm mode for no motion
- **Backups:** export everything as a `.json` file and import it back
- **Printing:** a clean weekly report

## Tech stack

- HTML, CSS, and plain JavaScript
- Fonts: Metal Mania, VT323, Silkscreen, and Caveat
- VS Code and Git

## How to run it

You need Python and Chrome.

1. Download the code:

```sh
git clone https://github.com/saanchi-tanisha/Inward-Offline-Ledger.git
cd Inward-Offline-Ledger
```

2. Start a local server in the project folder:

```sh
python -m http.server 8000
```

3. Open `http://localhost:8000/` in Chrome.

## Project structure

```
Inward-Offline-Ledger/
├── index.html        the page layout
├── style.css         the look and the penguin styles
├── credits.txt       credits and licences
├── assets/
│   └── mascot/
│       ├── penguin.png   my penguin
│       └── pupil.png     my pupil (optional)
├── fonts/
│   └── myhand.ttf    my handwriting (optional)
└── js/
    ├── data.js       saving, the numbers, the letter, honours
    ├── timer.js      the clock and check-ins
    ├── mascot.js     the penguin
    ├── views.js      every screen
    └── app.js        starts everything up
```

## Screenshots

![START](https://github.com/user-attachments/assets/34dbbd08-fd36-4d37-aeee-622009b4058c
)
![Weekly](https://github.com/user-attachments/assets/ffb7253a-47f4-479d-a896-9d10aaef9d12"
)
![STREAK](https://github.com/user-attachments/assets/e8ecc76f-815a-4f91-b990-f48e0a669e16
)
![SETTINGS](https://github.com/user-attachments/assets/cd5cf560-f827-4cff-9e7e-04d9f2d9de07" 
)
- **The data stays within browser(not a working app yet)** Nothing is uploaded. Export a backup any time.

Problems I ran into:
- **The buttons stopped working** because the page redrew every few seconds and wiped out what I was clicking. I changed it to redraw only when I'm not typing.
- **My Penguin's Eyes** they look weird even now, on the png I uploaded of the penguin, that initially looked extremely big or extremely small, or misplaced from the head of the penguin, yet now it seems fine to work it
- There were times my pages did not work at all, especially the different buttons for different tasks, so debugging it got hectic and even making up this whole project took more time due to silly errors like those, yet at the end all came together to life.

## AI disclosure

I used AI debug the code area that did not budge even after trying to figure out where it went wrong. I wrote down and tested every feature myself, but used ai to help plan the layout of my app and features I could add too.
