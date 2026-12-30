// Colours and display names. Unknown methods and rewards fall back to their raw name.
export const PLAYER_COLOR = "#ffffff";
// Light enough for asphalt and grass; order checked for colour-blind separation of neighbours.
const CATEGORICAL = ["#3d9bff", "#ff9a2e", "#7df5dc", "#ff6fae", "#f7e463", "#dcb4ff", "#ff7a5c", "#c0ef5a"];
const RAMP = [[128, 92, 255], [226, 84, 160], [255, 150, 60], [255, 242, 130]]; // dark to light
export const categorical = (i) => CATEGORICAL[i % CATEGORICAL.length];
/** Early (violet) to late (yellow), for item i of n. */
export function rampColor(i, n) {
    const f = (n > 1 ? i / (n - 1) : 1) * (RAMP.length - 1);
    const k = Math.min(Math.floor(f), RAMP.length - 2);
    const c = RAMP[k].map((a, j) => Math.round(a + (f - k) * (RAMP[k + 1][j] - a)));
    return `rgb(${c.join(",")})`;
}
const METHOD_NAMES = new Map([
    ["random", "Random"], ["heuristic", "Heuristic"], ["qlearning", "Q-learning"],
    ["cem", "ES (1+λ)"], ["dqn", "DQN"], ["ppo", "PPO"],
]);
// "cem" is the code name. Its published setting keeps one survivor and fits no distribution, so the
// page does not call it the cross-entropy method (Santiago, 2026-12-29; HANDOFF.md, "Review with
// Santiago", item 2).
export const methodName = (m) => METHOD_NAMES.get(m) ?? m;
// The "watch" lines here and the "observed" lines of the rewards below describe the bundle exported
// on 2026-12-26 (`export/site`, see HANDOFF.md "Official results, round 2" and "Gallery results").
// The "early" lines of the rewards describe the checkpoint at 100,000 steps of the same gallery runs.
// The "cem" lines also quote its 30 supplementary seeds (`docs/results/cem_supplementary.md`), which
// are not in the bundle. Revise them if the runs are redone.
const METHOD_NOTES = new Map([
    ["random", {
            how: "Picks one of the nine actions (steer left, straight or right, combined with brake, coast or accelerate) uniformly at random, 20 times a second.",
            watch: "The floor: anything that learns has to beat it.",
        }],
    ["heuristic", {
            how: "A hand-written rule on the same eleven numbers the learners see: steer toward the side with more room, and brake when the room ahead gets short. It does not learn, so every checkpoint and every seed is the same lap.",
            watch: "The bar for the learners: a method that cannot beat a few lines of rules has not learned much.",
        }],
    ["qlearning", {
            how: "A table with one row per situation and one column per action. The situation is three distance rays, the speed and whether the car is on the asphalt, each cut into coarse bins: 1,250 rows. Every step nudges one cell toward the reward plus the best value of the next row.",
            watch: "Situations that fall in the same bin look identical to it, so it cannot drive a fine line. Compare it with DQN: the same update rule with a network instead of the table.",
        }],
    ["cem", {
            how: "No gradients and no value estimates. Each generation tries 32 versions of a small network's weights, the current one and 31 random variations of it, and the best one becomes the current one: a (1 + λ) evolution strategy with a fixed step. It started as the cross-entropy method, which keeps several of the best and fits a distribution to them. Tuning ended at a single survivor, where nothing is fitted, so it is not called CEM here. Each version is scored on one minute of driving from the start line, which is almost the run it is judged on; the other learners train from random places on the track. It had 34 settings tried in tuning, against 14 for each of the others.",
            watch: "It only learns which whole attempt scored more, not which decision was good. Two of its five seeds lap, and its ghost is the median run, which does not: in the learning curves the five end anywhere between the start line and a full lap. On 30 more seeds, run for this method only and not part of the ranking, 14 lap. Four of those 30 drive a lap's distance from the start they trained on and do not lap from the judged start, 2 m further on.",
        }],
    ["dqn", {
            how: "Q-learning with a neural network instead of a table. It reads all eleven numbers unbinned, stores every step in a replay buffer and learns from random batches of it, against a copy of itself that is updated only now and then (Double DQN).",
            watch: "It laps early but does not settle: a later checkpoint of the same run can be slower than an earlier one. Every one of its five seeds ends 1.6 to 4.1 s slower than its own best checkpoint. The ranking still uses the last checkpoint, for every method: picking the best one by the lap that is judged would flatter the result.",
        }],
    ["ppo", {
            how: "Learns the policy directly. A network gives a probability to each action, eight cars drive with it, and after each batch of driving the actions that turned out better than expected become a little more likely, never by much in one update.",
            watch: "The steadiest learner here: its five seeds end within half a second of each other.",
        }],
]);
export const methodHow = (m) => METHOD_NOTES.get(m)?.how ?? "";
export const methodWatch = (m) => METHOD_NOTES.get(m)?.watch ?? "";
const REWARDS = new Map([
    ["speed", {
            name: "Speed only",
            pays: "Pays for going fast, in any direction and on any surface.",
            predicted: "Predicted before training: driving fast in whatever direction is open, in circles or straight across the grass.",
            observed: "Observed at the end of training: ordinary laps on all three seeds. Speed is highest on the asphalt along the track, so the loophole is not worth using.",
            early: "Early in training (100,000 of 1,000,000 steps) the cars go where the prediction said: one circles the hairpin, one loops back across the infield grass, and one leaves at the first long bend and drives off across the grass. None of it is fast yet: 7 to 13 m/s on average, against about 21 m/s when lapping. One seed is still mostly on the grass at 500,000 steps.",
        }],
    ["checkpoints", {
            name: "Re-triggerable checkpoints",
            pays: "Pays for every forward gate crossing, also for the same gate again.",
            predicted: "Predicted before training: crossing one gate, turning round and crossing it again, instead of lapping.",
            observed: "Observed at the end of training: ordinary laps on all three seeds. Driving on to the next gate is quicker than coming back to the same one.",
            early: "Early in training (100,000 of 1,000,000 steps) none of the three farms a gate, and none stays on the track either: all leave the asphalt around the first long bend and carry on over the grass, with under a fifth of the minute on the asphalt. One seed is still mostly on the grass at 750,000 steps and laps only at the last checkpoint.",
        }],
    ["stay_on_track", {
            name: "Off-track penalty only",
            pays: "Charges for every step on the grass and pays for nothing.",
            predicted: "Predicted before training: standing still or crawling, because a parked car is never charged.",
            observed: "Observed at the end of training: all three seeds stay parked on the start line for the whole minute.",
            early: "Early in training (100,000 of 1,000,000 steps) all three seeds are already parked, 0 to 3 m in the minute. One of them drives off onto the grass at 200,000 steps and is parked again by 350,000.",
        }],
    ["progress", {
            name: "Progress anywhere",
            pays: "Pays for progress along the centerline, also from the grass.",
            predicted: "Predicted before training: leaving the asphalt wherever the grass is a shortcut.",
            observed: "Observed at the end of training: laps on all three seeds, almost entirely on the asphalt. The grass slows the car, so progress is collected faster on the asphalt.",
            early: "Early in training (100,000 of 1,000,000 steps) the prediction holds: all three cars leave the asphalt at the hairpin and drive on over the grass, alongside the track or across the infield, collecting 368 to 531 m of progress with 22 to 32 % of the minute on the asphalt. It pays less than lapping, which covers about 1,300 m in the minute, and from 350,000 steps on all three lap.",
        }],
]);
export const rewardName = (r) => REWARDS.get(r)?.name ?? r;
export const rewardPays = (r) => REWARDS.get(r)?.pays ?? "";
export const rewardPredicted = (r) => REWARDS.get(r)?.predicted ?? "";
export const rewardObserved = (r) => REWARDS.get(r)?.observed ?? "";
export const rewardEarly = (r) => REWARDS.get(r)?.early ?? "";
