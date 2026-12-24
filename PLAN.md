# Plan

Order of work under `VISION.md`. An item is done when its check has been watched in the running game.

1. **The duel.** Done. `npm run bot`: who only attacks loses, a skilled player wins, the boss takes 60 to 120 s.
2. **Level one, The Belfry.** Done. `tools/browser/run.sh skilled 3` plays it from the title to the choice of a power;
   `tools/browser/run.sh "'only attacks'" 5` hears the third toll.
3. **Its art.** Done. `tools/browser/look.sh` photographs every moment, foe and boss attack.
4. **Its speed.** Done. `tools/browser/measure.sh` in the laptop's Firefox at 1080p: 60 fps, 1% lows above 50.
5. **The code.** In review.
6. **Live** at `/souls`: merge to main, CI publishes the container, the home server takes it, play the public link.
7. **Co-op for up to four.** The rules run apart from the screen, so the server runs the same code; each player's own
   machine judges that player's deflects, so lag never eats one. Check: several browsers finish a level with 100 ms of
   lag, and one drops out and comes back.
8. **Levels two and three**, each with its own place, colour, foes and a boss that fights by different rules. Each one
   passes checks 1 to 4. The live game gets each as soon as it is ready.
