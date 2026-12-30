## The problem

Six ways of producing a driver, compared on one track under one set of rules: a random policy, a hand-written heuristic, tabular Q-learning, a (1+λ) evolution strategy, DQN and PPO. The visitor drives the same car with the same controls, so the leaderboard has a human reference in it.

The ghosts are recordings. Nothing is inferred in the browser and no model served by anyone else is involved: each run was trained offline and the car's positions were saved 20 times a second; the page plays them back, interpolating between one and the next. The visitor's car is moved by a TypeScript copy of the simulator, which a parity test compares with the Python one within a tolerance.

## The environment

A top-down car on a closed track. Twenty times a second the driver sees eleven numbers (distance rays, speed, whether the car is on the asphalt) and picks one of nine actions: steer left, straight or right, combined with brake, coast or accelerate. A race is one lap from a standing start with a 60 s limit. There is no dataset: every method learns from its own driving in the simulator.

## Baselines

- **Random** is the floor: 29 m in the minute.
- **The heuristic** is a few hand-written rules on the same eleven numbers: steer toward the side with more room, brake when the room ahead gets short. It laps in 34.66 s, and a learner that cannot beat it has not learned much.

## The reward, and what broke on the way

The reward went through five versions before training started in earnest.

| Version | Pays | How it broke |
| --- | --- | --- |
| 1 | Progress minus a cost per step | The cost changes nothing: every episode lasts the same |
| 2 | Progress anywhere | Full throttle in a straight line: 222 m, 133 of them driving away across the grass |
| 3 | Progress on the asphalt only | Forward on the asphalt, back across the grass, repeat |
| 4 | New ground on the asphalt only | Not broken, but it depends on a record the car cannot observe |
| 5 | Signed progress minus a penalty per step on the grass | The one used |

The penalty was set at 2 by re-scoring saved runs: at 1, a loop that cuts back across the infield still earned more than slow clean driving, and it breaks even at 1.56.

## Results

Final checkpoint after 2,000,000 steps, five seeds per method.

| Method | Median run | Seeds with a lap |
| --- | --- | --- |
| PPO | 28.12 s | 5 of 5 |
| DQN | 31.12 s | 5 of 5 |
| Heuristic | 34.66 s | 5 of 5 |
| Q-learning (tabular) | 43.91 s | 5 of 5 |
| ES (1+λ) | 88 m, no lap | 2 of 5 |
| Random | 29 m, no lap | 0 of 5 |

## What failed

- **The evolution strategy is brittle.** It laps on two seeds of five, and its ghost, the median run, stops at 88 m. It started as the cross-entropy method and tuning ended at a single survivor, so it is published under the name of what it became. It also had 34 settings tried against 14 for the other methods, and it trains on very nearly the run it is judged on. On 30 more seeds, run for this method only and kept out of the ranking, 14 lap (95% interval 28% to 66%).
- **DQN does not settle.** Every one of its five seeds ends 1.6 to 4.1 s slower than its own best checkpoint. The cause was not isolated. The published version is Double DQN with an annealed learning rate and gradient clipping, chosen by tuning; no ablation was run, so nothing here says that Double DQN helps.
- **PPO stalled with its first settings**, near 285 m with no lap, and lapped with a reference library's defaults. The settings were the likely cause; that was not proven.
- **The reward-hacking gallery found one exploit in four.** PPO was trained on four misspecified rewards with a prediction written down before each. Only the reward that pays for nothing was exploited: the car parks. The other three predictions were refuted at the end of training and are shown as refuted. Early in training (100,000 of 1,000,000 steps) those cars do leave the asphalt, with three caveats: that checkpoint was chosen after seeing the numbers, an early car on the grass is also a car that cannot corner yet, and there are three seeds per reward.

## How it was evaluated

- Each ghost is its method's **median** run of five seeds at the **final** checkpoint, never the best seed and never a run's best checkpoint. Choosing a checkpoint by the lap that is judged would be selection on the test.
- Five seeds give ranges, not confidence intervals. The evaluation is one deterministic lap from one standing start, so it does not measure how a policy copes with other situations.
- There were two official rounds. The evolution strategy was tuned again after its first official seeds had been seen, so those seeds could no longer test it, and the second round used new seeds for every method. For the four methods that work, the second round repeats the first: PPO 28.12 s against 27.92 s, DQN 31.12 s against 30.69 s, Q-learning 43.91 s against 49.46 s.
- The tuning protocol was amended twice while it ran, each time with results in view and each time written down before the runs it affected. The published results are on seeds that tuning never saw. Nothing here claims that the adopted settings are the best ones.
- DQN and PPO were checked against a reference library on the same environment. The check is loose: it would catch an implementation that does not learn, and it does not show equivalence. It was run at 500,000 steps, not the 2,000,000 of the results, and for DQN with Double switched off, because the library does not have it: it does not cover the published Double DQN.

## Who wrote what

The simulator, the methods and the page were written by AI coding agents. I set the scope and the constraints, decided the reward, and went through the disputed results one at a time. I have not written code in this project and I have not reviewed the code yet.
