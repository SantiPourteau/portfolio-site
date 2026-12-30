## The problem

Six ways of producing a driver, compared on one track under one set of rules: a random policy, a hand-written heuristic, tabular Q-learning, a (1+λ) evolution strategy, DQN and PPO. The visitor drives the same car with the same controls, so the leaderboard has a human reference in it.

## The environment

A top-down car on a closed track. Twenty times a second the driver sees eleven numbers (distance rays, speed, whether the car is on the asphalt) and picks one of nine actions: steer left, straight or right, combined with brake, coast or accelerate. A race is one lap from a standing start with a 60 s limit. There is no dataset: every method learns from its own driving in the simulator.

## Baselines

- **Random** is the floor: 29 m in the minute.
- **The heuristic** is three hand-written rules on the same eleven numbers. It steers toward the side where the rays see more room. It works out the highest speed from which it can still brake before what is ahead: it brakes when faster and accelerates when slower. And on the grass it slows to 4 m/s and steers toward the side with less room to get back on the track. Its constants were picked by hand on this same track. It laps in 34.66 s and is the yardstick for the methods that learn.

## The reward, and what broke on the way

The reward went through five versions before training started in earnest.

| Version | Pays | How it broke |
| --- | --- | --- |
| 1 | Progress minus a cost per step | The cost changes nothing: every episode lasts the same |
| 2 | Progress anywhere | Full throttle in a straight line: 222 m, 133 of them driving away across the grass |
| 3 | Progress on the asphalt only | Forward on the asphalt, back across the grass, repeat |
| 4 | New ground on the asphalt only | Not broken, but it depends on a record the car cannot observe |
| 5 | Signed progress minus a penalty per step on the grass | The one used |

In the first three the driver did what the reward paid for, not what was wanted:

- **Version 1.** The cost per step was meant to hurry the driver, but a race always lasts 60 s: neither leaving the track nor crossing the line ends it. Everyone pays the same total cost, so it does not tell one driver from another. It was dropped on this argument, without an experiment.
- **Version 2.** Progress is measured by projecting the car onto the centre line of the track, wherever the car is. A car that drives straight off across the grass keeps earning while that projection moves forward. The driver held full throttle without steering: 222 m in 60 s, 133 of them driving away across the grass.
- **Version 3.** With pay on the asphalt only, going backwards across the grass stopped costing anything. The driver went forward on the asphalt, came back across the grass and was paid for the same stretch again: in the saved run, 147 m forward and 157 m back.
- **Version 4.** It pays each stretch only the first time it is covered, which closes the previous trick. But it needs a record of where the car has already been, and that is not among the eleven numbers the driver sees. It was dropped on a principle: the reward depends only on what the car can perceive.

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
