---
title: "The theory behind the six drivers"
description: "What mathematical problem a car solves when it learns to complete a lap, what each of the six methods learns and from what signal, and what can and cannot be claimed about their results."
---

**What you will be able to explain after reading this.** Why driving can be framed as a Markov decision process. Why a reasonable reward can pay for something absurd. What separates a Q-table, an evolution strategy, DQN and PPO. What the λ in GAE controls. Why the published run is the median one at the final checkpoint. And which failures were left without an established cause. The results are in the write-up; this page covers the why.

The "In this project" boxes contain what was chosen and what was measured. Outside them there is only general theory, with made-up numbers in the examples so that the arithmetic can be done by hand.

## The problem as a decision process

### State, action, reward

A car looks, chooses, moves and receives a score. Nobody tells it which action was the right one, only how much the outcome was worth.

The loop is formalized as a **Markov decision process** (MDP): a set of states $s$, a set of actions $a$, a transition $P(s' \mid s, a)$ that says which state comes next, a reward $r$ and a discount $\gamma \in [0, 1)$ (Sutton and Barto, 2018). "Markov" means that the current state is enough to predict what comes next.

<figure>

![Loop between two boxes, the driver on the left and the simulator on the right. The simulator sends the driver eleven observations: nine distance rays, the speed and an asphalt flag. The driver sends back one of nine actions from a grid of three steering by three pedal options. A third arrow carries the reward. The cycle repeats every 50 ms.](./theory-figures/loop.en.svg)

<figcaption>

The driver sees only eleven numbers. The reward is used to train, not to drive.

</figcaption>
</figure>

<aside class="project-note">

**In this project**

The simulator keeps position, heading and speed. The driver receives eleven numbers: nine distances to the edges, the speed and an asphalt flag. It picks one of nine actions (three for steering times three for the pedals) every 50 ms. The transition is deterministic: the randomness in training comes from initialization, starting points, exploration and sampling. The documents give no justification for those angles, that frequency or that action set.

</aside>

<!-- fuente: src/rl_racing/physics.py:3-32,46-53 / sim.py:246-256 / params.json:2-13 / hoja de hechos, secciones 1 y 8.10 -->

### Return and discount

It pays to lose a little now if that avoids losing a lot later. The discount sets how much that later weighs.

Example: three steps with rewards 0.5, 0.8 and −1.5 (the car makes good progress and ends up on the grass). With $\gamma = 0.99$, the sum is:

$$0.5 + 0.99 \cdot 0.8 + 0.99^2 \cdot (-1.5) \approx -0.178$$

If $r_t$ is the reward that follows decision $t$, the **return** is:

$$G_t = \sum_{k=0}^{\infty} \gamma^k\, r_{t+k}$$

A constant reward $r$ accumulates $r/(1-\gamma)$. That is why $1/(1-\gamma)$ is read as an effective horizon, in steps.

<aside class="project-note">

**In this project**

Q-learning, DQN and PPO use $\gamma = 0.99$: 100 decisions, or a 5 s horizon. The evolution strategy sums without discounting. Tuning tried 0.995 for PPO and 0.95 for Q-learning, with one seed; neither advanced to the next stage.

</aside>

<!-- fuente: methods/qlearning.py:30 / methods/dqn.py:43 / methods/ppo.py:54 / methods/cem.py:294-315 / docs/results/tuning.md:47,69 / 5 s: derivado -->

### Observing is not knowing the state

Two identical straights produce the same rays, even if one ends in a hairpin and the other does not. To anyone who sees only the rays, they are the same situation.

When the observation $o$ does not determine the state, the problem is a **partially observable** MDP. In general, the optimal policy needs the history or a summary of it (Kaelbling et al., 1998). One that looks only at $o_t$ loses that guarantee. From here on the text writes $s$ even when the input is an observation.

<aside class="project-note">

**In this project**

The driver does not see its position, its absolute heading, the time or the finish line. Seen that way, the problem is partially observable. This is a theoretical reading made by this page: the project did not address the topic.

</aside>

<!-- fuente: sim.py:246-256 / HANDOFF.md:962-966 / hoja de hechos, secciones 1 y 8.7 -->

### Cutting off is not ending

Time runs out while the car is at full throttle. The episode was cut off, but the straight goes on. If the algorithm records "there is nothing after this", it learns that this straight is worth little.

Example: at the last step, $r = 0.6$, and the next situation is worth 40. Treated as a cutoff, the target is $0.6 + 0.99 \cdot 40 = 40.2$. Treated as an ending, it is 0.6.

Completing the return with an estimated value is called **bootstrapping**. In a **terminal** state it does not apply, because the future is worth zero. In a **truncation** it does, when the time limit is a training convenience and not part of the task. If the limit were part of the task, the remaining time should be included in the observation (Pardo et al., 2018).

<aside class="project-note">

**In this project**

There are no terminal states: neither leaving the asphalt nor crossing the finish line ends the episode. The three methods that estimate values always bootstrap, from the observation before the reset. Episodes last 60 s, except in PPO, which trains with 10 s. That value was chosen under an earlier reward, with which 60 s did not work; 30 was tried later and 10 stayed.

</aside>

<!-- fuente: env.py:17,80 / methods/qlearning.py:115-120 / methods/dqn.py:10-15 / methods/ppo.py:9-13,60-62 / HANDOFF.md:959-966,1576-1577 -->

## Policy and value

A **policy** $\pi(a \mid s)$ gives the probability of choosing each action. Improving it requires comparing what a situation is worth with what each action is worth in it.

Example: before a corner, accelerating is worth 12, coasting 11 and braking 7. If the policy chooses them with probabilities 0.5, 0.3 and 0.2, the situation is worth $0.5 \cdot 12 + 0.3 \cdot 11 + 0.2 \cdot 7 = 10.7$. Accelerating is 1.3 above the usual; braking, 3.7 below.

Those three quantities are the **state value**, the **action value** and the **advantage**:

$$V^\pi(s) = \mathbb{E}_\pi[G_t \mid s_t = s], \qquad Q^\pi(s,a) = \mathbb{E}_\pi[G_t \mid s_t = s, a_t = a], \qquad A^\pi(s,a) = Q^\pi(s,a) - V^\pi(s)$$

The return is the first reward plus the return that follows. That gives the **Bellman equation** and its optimal version (Sutton and Barto, 2018):

$$V^\pi(s) = \mathbb{E}\big[r + \gamma V^\pi(s')\big], \qquad Q^*(s,a) = \mathbb{E}\big[r + \gamma \max_{a'} Q^*(s',a')\big]$$

The second one is the basis of value methods: if $Q^*$ is known, driving well means choosing the action with the highest $Q^*$.

<aside class="project-note">

**In this project**

Q-learning and DQN learn $Q$ and choose the maximum. PPO learns $\pi$ and $V$ in two separate networks. The evolution strategy learns a policy without estimating values.

</aside>

<!-- fuente: methods/qlearning.py:100-134 / methods/dqn.py:108-150 / methods/ppo.py:111-128 / methods/cem.py:109-134 -->

## The reward and its design

### What gets optimized is what is written

If every meter forward is paid and the way back is not charged, the profitable thing is to go back and forth. There is no cheating: it is the solution to the problem as written.

**Reward hacking** is the name for a solution that maximizes the written function and contradicts the intent of whoever designed it (Amodei et al., 2016). A classic case, recounted by Ng et al. (1999), is a simulated bicycle that was paid for getting closer to the goal and not charged for moving away: it learned to ride in circles.

Example: a car advances 5 units on the asphalt and undoes them across the grass in 4 steps. If only the asphalt counts, the cycle pays +5 and is worth repeating. If progress is signed, it pays $5 - 5 = 0$. With a penalty of 2 per step on the grass, it pays −8.

One defense is to pay differences of a potential $\Phi$, a function of the state. Without discounting, cycles cancel out on their own. The general form that preserves the optimal policy when added to a given reward is (Ng et al., 1999):

$$F(s, s') = \gamma\,\Phi(s') - \Phi(s)$$

### Five versions

<aside class="project-note">

**In this project**

The reward went through five versions (evidence in the write-up). Each failure illustrates a mechanism:

1. **Progress minus a cost per step.** If every episode lasts the same, the same constant is subtracted from every policy and their order does not change. This is an argument, not an experiment.
2. **Progress anywhere.** Progress is that of the projection onto the centerline. A car driving away across the grass can keep moving that projection. What gets paid is the shadow, not the path.
3. **Progress on the asphalt only.** Coming back across the grass is free: the bicycle's cycle appears.
4. **New ground only.** It closes the cycles, but the payment depends on a record of what has already been covered. It did not break: it was rejected.
5. **Signed progress minus a penalty per step that ends on the grass.** The one used: $r = \Delta/1.6 - 2 \cdot [\text{grass}]$. $\Delta$ is the progress in meters, and 1.6 m is the distance covered in one decision at terminal speed.

</aside>

<!-- fuente: HANDOFF.md:1148-1159 / README.md:202-203 / rewards.py:29-55 / v3 y la bicicleta: analogía de esta página -->

<figure>

![Top view of a stretch of track with its centerline. The car leaves the corner in a straight line and carries on across the grass. From several positions, dotted segments run to the nearest point of the centerline, and the stretch swept by those projections is highlighted as paid progress.](./theory-figures/projection.en.svg)

<figcaption>

Reward 2 pays the stretch that the projection sweeps along the centerline, even though the car is driving away. A schematic, not to scale.

</figcaption>
</figure>

### What the car can perceive

If the same situation pays 1 the first time and 0 the second, and nothing in the input tells the two apart, the best single estimate is 0.5: wrong every time. A reward that depends on something unobserved adds noise that the policy cannot explain.

<aside class="project-note">

**In this project**

Version 4 was discarded on a principle of Santiago's: the reward depends only on what the car can perceive. The driver cannot tell new ground from repeated ground. For the same reason, ending the episode at the finish line, which it does not see, was discarded.

There is a nuance. Signed progress is not among the eleven inputs either: the simulator computes it from the centerline. The difference is that it depends on the current transition and not on the history of the episode.

</aside>

<!-- fuente: HANDOFF.md:959-966 / rewards.py:37-45 / sim.py:212-216,246-256 / el matiz es lectura de esta página, no está en los documentos -->

### How much to charge for the grass

If a behavior makes progress $P$ and spends $n$ steps on the grass, with penalty $c$ its net is $P - c\,n$. It breaks even against an alternative with net $B$ when:

$$c^* = \frac{P - B}{n}$$

The threshold depends on the alternative.

<aside class="project-note">

**In this project**

The problematic behavior was a loop that cuts the hairpin across the infield: 490 units of progress and 314 steps on the grass. Against **staying parked** ($B = 0$) it breaks even at $490/314 \approx 1.56$. Against **slow clean driving** ($B = 173$) it breaks even at $(490-173)/314 \approx 1.01$. With a penalty of 1, the loop wins narrowly: 176 against 173. With 2, it loses to both: −138.

The calculation re-scores saved runs, none of them optimized for version 5. A large penalty can also make the agent timid: the evolutionary search, before tuning, ended up parked on both of its seeds. That mechanism was read from the logs; it was not tested with an ablation.

</aside>

<!-- fuente: HANDOFF.md:1161-1179,1217-1222,1243-1247 / 1,01: derivado de la misma tabla -->

### A gallery with refuted predictions

A misspecified reward is not always exploited. The unwanted behavior has to pay more than the wanted one **in that environment**, and the algorithm has to find it.

<aside class="project-note">

**In this project**

PPO was trained on four misspecified rewards with a prediction written down before each, with three seeds per reward. One was confirmed: if all the reward does is punish the grass, the car parks. Paying for speed, gate crossings or progress without a penalty ended in normal laps. Those three predictions were **refuted** at the end of training.

The documented explanation is that the grass slows the car down and that going back to the same gate takes longer than carrying on to the next one. On this track, then, the lap would be what pays most. That is a reading, not a proof of the optimum. Nor does it show that PPO resists reward hacking. At 10% of training those cars did drive on the grass (see the write-up and its caveats).

</aside>

<!-- fuente: HANDOFF.md:601-619,648-654,1416-1443 / rewards.py:58-96 -->

## Six methods, one ladder

Two questions order the methods: what is learned, and from what signal.

<figure>

![Ladder with six rungs, each with a method, what it learns and from what signal. Random: nothing, no signal. Heuristic: nothing, hand-written rules. Q-learning: a table, from the one-step temporal-difference error. Evolution strategy: the weights of a policy, from one number per episode. DQN: a Q network, from temporal-difference errors on batches from the replay buffer. PPO: a policy and a critic, from advantages on recent data. The three methods that estimate values have a different color.](./theory-figures/ladder.en.svg)

<figcaption>

What each method learns and the signal it learns from. The order is conceptual, not a ranking of results.

</figcaption>
</figure>

### Random and heuristic: no learning

A random policy measures how much can be achieved knowing nothing. A hand-written rule, how much can be achieved without data.

Example of a rule: to be able to stop within $d$ meters with deceleration $b$, the maximum speed is $v = \sqrt{2\,b\,d}$. With $d = 10$ m and $b = 12.8$ m/s², that gives 16 m/s.

<aside class="project-note">

**In this project**

The random policy draws one of the nine actions with equal probability. The heuristic steers toward the side with more room and uses that braking rule, with 80% of the car's braking and a 3 m margin. Its constants were chosen with 16 evaluations by hand on the same track. Neither of the two learns.

</aside>

<!-- fuente: methods/random.py:21-33 / methods/heuristic.py:1-15,59-77 / 0,8 x 16 m/s² = 12,8: derivado de params.json -->

### Tabular Q-learning: a spreadsheet of values

A spreadsheet has one row per situation and one column per action. After each step, one cell is corrected toward what has just happened.

Example: the cell is worth 10, the reward received is $r = 0.6$ and the best cell in the next row is worth 10. The target is $0.6 + 0.99 \cdot 10 = 10.5$. With learning rate $\alpha = 0.1$, the cell moves to $10 + 0.1 \cdot 0.5 = 10.05$.

The difference between target and estimate is the **temporal-difference error** (TD). The rule is (Watkins and Dayan, 1992):

$$Q(s,a) \leftarrow Q(s,a) + \alpha\,\big[r + \gamma \max_{a'} Q(s',a') - Q(s,a)\big]$$

It is an **off-policy** method: it learns the value of always choosing the best action even though the data come from exploratory behavior. It converges to $Q^*$ if every state-action pair is visited without limit, the table represents the state and $\alpha$ decreases appropriately (Watkins and Dayan, 1992).

Continuous inputs are cut into bins. With few bins, different situations get mixed; with many, almost every row goes unvisited.

**Optimistic initialization** starts the table above the possible values. What has been tried goes down, what has not been tried looks better, and it gets explored (Sutton and Barto, 2018).

<aside class="project-note">

**In this project**

It uses three rays and the speed, in five bins each, plus the flag: $5^3 \cdot 5 \cdot 2 = 1{,}250$ states. With five rays there were 31,250, and about 320 were visited. The official runs visited between 294 and 376. With a constant $\alpha$ and aggregated states, the convergence theorem does not apply as stated.

The table starts at 10. The code calls it "optimistic", but **10 is not an upper bound**. It is equivalent to being paid 0.1 per step forever, and the heuristic averages $678/1200 \approx 0.57$, more than 50 in discounted value. At first, an action that pays less than 0.1 goes down and gives way to the untried ones; one that pays more goes up and is repeated.

</aside>

<!-- fuente: methods/qlearning.py:3-7,27-44,76-78,100-134 / HANDOFF.md:1171,1540-1542 / docs/results/official_runs/qlearning/seed*/metrics.jsonl / 0,1 por paso, 0,57 y 57: derivados -->

### Gradient-free search: an evolution strategy

The current driver is copied with small random variations in its weights, all the copies drive, and the best one is kept. The final score is enough.

Example with a single weight. The parent is 0.1 and scores 210 points; three children are 0.3, −0.2 and 0.6, and score 230, 195 and 40. The new parent is 0.3.

That is a $(1+\lambda_{\text{ES}})$ **evolution strategy**: one parent $\theta$ and $\lambda_{\text{ES}}$ children competing together (Beyer and Schwefel, 2002):

$$\theta_i = \theta + \sigma\,\varepsilon_i, \quad \varepsilon_i \sim \mathcal{N}(0, I), \qquad \theta \leftarrow \arg\max_{\vartheta \in \{\theta,\, \theta_1, \dots, \theta_{\lambda_{\text{ES}}}\}} f(\vartheta)$$

The "+" sign indicates that the parent competes. With a deterministic evaluation $f$, the best score never goes down; the risk is stagnation (Beyer and Schwefel, 2002).

The **cross-entropy method** (CEM) does something else: it takes an elite group and uses it to fit the parameters of a sampling distribution (de Boer et al., 2005). With the two best samples in the example, a Gaussian would have mean 0.2 and standard deviation 0.1. The next generation would search in a different place **and with a different spread**.

<aside class="project-note">

**In this project**

The method started as CEM and is still called `cem` in the code. Tuning ended at a single elite. With one there is no spread to estimate: the mean jumps to the best and $\sigma$ stays fixed at 0.2 from the first update on. That is why it is published as ES (1+λ), with $\lambda_{\text{ES}} = 31$. With several elites and a standard deviation computed from them, it would be CEM.

Each member drives one 60 s episode from a single starting point, and its score is the sum of rewards. One generation costs $32 \cdot 1{,}200 = 38{,}400$ steps: 52 updates in the whole budget. A rule that adapts $\sigma$ was tried and not chosen; five seeds do not separate those settings.

</aside>

<!-- fuente: methods/cem.py:9-19,62-90,156-198,273-274,315-327 / HANDOFF.md:549-569,907-935 -->

### DQN: the spreadsheet becomes a network

A spreadsheet does not know that 7.9 m and 8.1 m are alike. A network can generalize: it receives the observation and returns one value per action. In exchange, correcting one situation changes others.

Approximating with a network, bootstrapping and learning off-policy can make learning unstable. Sutton and Barto (2018, section 11.3) call that combination the "deadly triad". Against the instability, DQN adds two pieces (Mnih et al., 2015):

- **Replay memory.** Transitions are stored and training uses random samples of them. It breaks the correlation between consecutive steps and reuses data.
- **Target network.** The target is computed with a copy $\bar\theta$ that is updated every so often, to avoid chasing a moving target.

The **Huber** loss is quadratic for small errors and linear for large ones. With threshold 1, an error of 5 costs 4.5 and not 12.5: one extreme target does not dominate the batch.

**Double DQN** addresses another problem. Two actions are worth 10, and each estimate is off by +1 or −1 with equal probability. The maximum of the two averages $(11 + 11 + 11 + 9)/4 = 10.5$: taking the maximum of noisy estimates inflates the value. The correction is to choose with one network and evaluate with another (van Hasselt et al., 2016):

$$y = r + \gamma\, Q_{\bar\theta}\big(s',\, \arg\max_{a'} Q_\theta(s',a')\big)$$

<aside class="project-note">

**In this project**

The network has two layers of 128 units. The memory holds 200,000 transitions, batches are of 256 and the target copy is refreshed every 10,000 steps. Tuning adopted, by score and not by diagnosis, Double DQN, an annealed learning rate, less frequent copies and gradient clipping.

**Overestimation was not measured and no ablation was run.** The only like-for-like comparison of Double DQN is one seed at 500,000 steps: 1,151 m without and 1,142 m with. Nothing shows that it helps here. The check against Stable-Baselines3 (Raffin et al., 2021) was run with that option switched off, so it does not cover the published variant.

</aside>

<!-- fuente: methods/dqn.py:33-54,108-138,223-245 / HANDOFF.md:704-718,1109-1118,1543-1548 -->

### Policy gradient: from REINFORCE to PPO

The policy is adjusted directly: more probability for what turned out better than expected, less for what turned out worse.

Example: "accelerate" has probability 0.6 and the return was 3. With a softmax policy, the derivative of $\log \pi$ with respect to that action's internal score (logit) is $1 - 0.6 = 0.4$. With step size 0.1, the score goes up by $0.1 \cdot 3 \cdot 0.4 = 0.12$. But if the usual return in that situation was 4, accelerating turned out **worse**. Subtracting that reference flips the sign: $0.1 \cdot (3-4) \cdot 0.4 = -0.04$.

The **policy gradient theorem** says that there is no need to differentiate the environment (Sutton et al., 2000):

$$\nabla_\theta J(\theta) \propto \mathbb{E}_{\pi_\theta}\big[\nabla_\theta \log \pi_\theta(a \mid s)\; Q^{\pi_\theta}(s,a)\big]$$

**REINFORCE** uses the observed return in place of $Q$ and allows subtracting a **baseline** that does not depend on the action, without introducing bias (Williams, 1992). With $V(s)$ as the baseline, the multiplier is an estimate of the advantage. When a second network learns $V$ and is used for bootstrapping, the scheme is called **actor-critic**.

One problem remains: after a large step, the data no longer represent the policy. **PPO** reuses each batch of data several times, but removes the incentive to move away. It compares the new and old probabilities, $\rho = \pi_\theta(a \mid s)/\pi_{\text{old}}(a \mid s)$, and clips (Schulman et al., 2017):

$$L^{\text{clip}} = \mathbb{E}\big[\min\big(\rho\, A,\; \operatorname{clip}(\rho,\, 1-\epsilon,\, 1+\epsilon)\, A\big)\big]$$

Example with $\epsilon = 0.2$: the probability went from 0.4 to 0.6, and $\rho = 1.5$. With advantage +2, the objective is $\min(3;\ 2.4) = 2.4$: the curve is flat and there is no longer a reward for going higher. With advantage −2, it is $\min(-3;\ -2.4) = -3$: the clipping does not act and the gradient keeps pushing toward a correction. Clipping removes incentives; it does not guarantee closeness.

<figure>

![Two plots of the clipped objective against the ratio between the new and the old probability. On top, with advantage +2, it rises until 1.2 and stays flat at 2.4. Below, with advantage -2, it is flat at -1.6 until 0.8 and then falls; at 1.5 it is worth -3.](./theory-figures/clip.en.svg)

<figcaption>

Objective for one sample with advantage +2 (top) and −2 (bottom); the band runs from $1-\epsilon$ to $1+\epsilon$. Only the side where moving further away would improve the objective is flattened.

</figcaption>
</figure>

<aside class="project-note">

**In this project**

Actor and critic are separate networks with two layers of 64 units. Each update collects 16,384 transitions from 8 cars and goes over them 10 times in batches of 64: 2,560 gradient steps. The clip range is 0.2 and was never varied. At evaluation the most probable action is taken. Tuning changed two things from the Stable-Baselines3 defaults: an annealed learning rate and an entropy bonus.

</aside>

<!-- fuente: methods/ppo.py:35-64,111-128,151-185 / HANDOFF.md:971-980 / docs/results/tuning.md:36-53 -->

## Advantage and GAE

The advantage is estimated. One option is to trust the critic after one step; the other is to wait for many rewards. The first inherits the critic's errors (**bias**). The second accumulates the randomness of everything that happened afterwards (**variance**).

Example: the rewards 0.5, 0.8 and −1.5 from before, and a critic that estimates 2, 1.8, 1 and 1.2 for the four situations. The TD error at each step is $\delta_t = r_t + \gamma V(s_{t+1}) - V(s_t)$, and with $\gamma = 0.99$ it gives:

- $\delta_0 = 0.5 + 0.99 \cdot 1.8 - 2 = 0.282$
- $\delta_1 = 0.8 + 0.99 \cdot 1 - 1.8 = -0.010$
- $\delta_2 = -1.5 + 0.99 \cdot 1.2 - 1 = -1.312$

**Generalized advantage estimation** (GAE) adds them up with decreasing weight (Schulman et al., 2016):

$$\hat{A}_t = \sum_{l \ge 0} (\gamma\lambda)^l\, \delta_{t+l} = \delta_t + \gamma\lambda\, \hat{A}_{t+1}$$

With $\lambda = 0.95$, $\gamma\lambda = 0.9405$. Working backwards: $\hat{A}_2 = -1.312$, $\hat{A}_1 \approx -1.244$ and $\hat{A}_0 \approx -0.888$. With a single step, the first action looked good (+0.282). GAE passes part of the exit onto the grass back to it.

The extremes make the parameter clear. $\lambda = 0$ leaves only $\delta_t$: less variance, and more bias if the critic is wrong. $\lambda = 1$ uses all the available rewards: here, −1.014, with more variance.

<aside class="project-note">

**In this project**

PPO uses $\gamma = 0.99$ and $\lambda = 0.95$. **The $\lambda$ of GAE was never varied**: there is no measurement of its effect here. At a time cutoff, the last step bootstraps and the sum does not cross into the next episode. Advantages are normalized per batch.

</aside>

<!-- fuente: methods/ppo.py:54-55,67-94,165-166,268 / docs/results/tuning.md:36-53 / hoja de hechos, sección 8.2 -->

## Exploration

A driver that always repeats the best it knows does not discover a better braking point. Randomness has to be injected, and where it is injected distinguishes the methods.

- **In the action, blindly.** With $\varepsilon$-greedy, a random action is chosen with probability $\varepsilon$ and the best known one the rest of the time.
- **In the action, according to the policy.** A stochastic policy explores by sampling. An **entropy bonus** rewards not concentrating too early (Mnih et al., 2016). The entropy is $H(\pi) = -\sum_a \pi(a \mid s) \log \pi(a \mid s)$. With nine equally likely actions it is $\ln 9 \approx 2.20$; with a single certain one, 0.
- **In the parameters.** The whole driver is perturbed and left to drive without randomness. The variation is coherent throughout the episode, but it yields a single number per trial.

<aside class="project-note">

**In this project**

Q-learning and DQN lower $\varepsilon$ in a straight line from 1 to 0.05 over the first 400,000 steps; at 200,000 it is 0.525. PPO samples from its policy, with a bonus of weight 0.01. The ES perturbs the weights with $\sigma = 0.2$, after a first generation with 1. Q-learning, DQN and PPO also start from random points on the track. The ES always trains from the same one.

</aside>

<!-- fuente: methods/qlearning.py:31-33,93-97,197-201 / methods/dqn.py:47-49,207-210 / methods/ppo.py:57,172,242 / methods/cem.py:79-86,273 / track.py:262-269 -->

## Seeds and protocol

### Why repeat

The seed fixes the randomness of training. Changing it leaves the method intact and can change the result. Henderson et al. (2018) split ten runs, identical except for the seed, into two groups of five and obtained statistically different curves. With few runs, the uncertainty should be shown (Agarwal et al., 2021).

When the best run, checkpoint or configuration is chosen with the same measure that is later reported, the result comes out optimistic (Cawley and Talbot, 2010). That is selection on the test. Remedies: choose with other data, or do not choose.

The median has another advantage when some runs give a time and others do not finish. Ordering them is enough, with no averaging of seconds and meters.

<aside class="project-note">

**In this project**

The published run is the **median** of five, at the **final** checkpoint. The evaluation is a single deterministic episode: using it to choose the best checkpoint would be selection on the test. As for the median, the documents say only that the run must not be the best one; the ordering argument is this page's.

The tuning seeds are never the official ones. There were two rounds because the ES was tuned again **after** its official seeds had been seen, so those seeds could no longer test it. The second round used new seeds for all six methods.

</aside>

<!-- fuente: HANDOFF.md:749-751,860-876,948-951,1039-1042 / README.md:192 / evaluate.py:1-6,57-89 -->

### What five seeds say and what thirty say

If a method completes the lap $k$ times in $n$ independent runs, $k$ follows a binomial with unknown probability $p$. The Clopper and Pearson (1934) interval collects the values of $p$ that the observations do not rule out. With small $n$ it is wide.

<aside class="project-note">

**In this project**

Five seeds give an observed **range**, not a confidence interval. On thirty additional seeds, run for the ES only and kept out of the table, 14 completed the lap: 47%, with a 95% interval of 28% to 66%. If the true rate were $14/30$, getting 4 or more out of 5 would happen about 15% of the time, and exactly 2 out of 5, 33%. The 4 out of 5 from tuning and the official 2 out of 5 do not contradict each other. By lap rate, five seeds do not separate the ES from PPO either ($p = 0.17$).

</aside>

<!-- fuente: HANDOFF.md:435-445,499-501 / docs/results/cem_supplementary.md / 15 % y 33 %: derivados con la binomial -->

## What failed, seen from the theory

Theory offers candidates. Establishing a cause requires changing one thing and measuring.

<aside class="project-note">

**In this project**

- **DQN does not settle.** Its five seeds all end slower than their own best checkpoint. There are theoretical suspects: moving targets, the triad, overestimation, data that change with the policy. Q-values were not logged and none of the suspects was tested. **Cause not established.**
- **PPO stalled with its first settings.** It took 64 gradient steps per update; with the reference library's defaults it went to 2,560 and completed the lap. Over 300,000 environment steps that is about 2,300 against 47,000. It is the likely cause, but five values changed at once. It was the settings and not a defect that prevented learning; **which of the five was not isolated**.
- **The ES is brittle.** There are two kinds of failure. In one, the search stagnates: 11 of the 16 failures in thirty seeds. Theory warns of that risk in "+" selection, but **why it gets stuck here is not established**. In the other, the policy works from its own starting point and fails from the official one, 2 m further on: 4 of 16. What was optimized is a single run, very nearly the one it is judged on. The remaining failure covers the distance but does not achieve a valid lap.

</aside>

<!-- fuente: HANDOFF.md:722-745,1195-1207,1260-1280,1543-1548 (DQN y PPO) / HANDOFF.md:491-547 (ES) / 2.300 y 47.000: derivados, coherentes con "20 times more gradient steps", HANDOFF.md:1537-1539 -->

## What this project cannot support

<aside class="project-note">

**In this project**

Questions left without a measured answer:

- **Which component helps.** There are no ablations of Double DQN, the annealed learning rate, clipping, entropy, GAE or epochs. Tuning compared settings with few seeds.
- **Generalization.** There is a single track and a single evaluation start.
- **Sample efficiency.** There are curves by checkpoint, not an analysis.
- **How far away the optimum is.** There is no bound on the best possible lap.
- **Rewards 1 to 3.** Their description survives, not their code or any identifiable runs.
- **Equivalence with the reference library.** The criterion was loose: it would catch an implementation that does not learn.
- **Equal effort.** The ES had 34 settings tried; the other three learning methods, 14 each.
- **What was not tried.** Stacked observations, recurrent networks, continuous actions, SAC.

</aside>

<!-- fuente: hoja de hechos, sección 8 / HANDOFF.md:567-569,1411-1412,1516-1523 -->

## References

- Agarwal, R., Schwarzer, M., Castro, P. S., Courville, A. and Bellemare, M. G. (2021). *Deep Reinforcement Learning at the Edge of the Statistical Precipice*. NeurIPS 2021. [arXiv:2108.13264](https://arxiv.org/abs/2108.13264)
- Amodei, D., Olah, C., Steinhardt, J., Christiano, P., Schulman, J. and Mané, D. (2016). *Concrete Problems in AI Safety*. [arXiv:1606.06565](https://arxiv.org/abs/1606.06565)
- Beyer, H.-G. and Schwefel, H.-P. (2002). *Evolution strategies: A comprehensive introduction*. Natural Computing, 1(1), 3-52. [doi:10.1023/A:1015059928466](https://doi.org/10.1023/A:1015059928466)
- Cawley, G. C. and Talbot, N. L. C. (2010). *On Over-fitting in Model Selection and Subsequent Selection Bias in Performance Evaluation*. Journal of Machine Learning Research, 11, 2079-2107. [jmlr.org](https://www.jmlr.org/papers/v11/cawley10a.html)
- Clopper, C. J. and Pearson, E. S. (1934). *The Use of Confidence or Fiducial Limits Illustrated in the Case of the Binomial*. Biometrika, 26(4), 404-413. [doi:10.1093/biomet/26.4.404](https://doi.org/10.1093/biomet/26.4.404)
- de Boer, P.-T., Kroese, D. P., Mannor, S. and Rubinstein, R. Y. (2005). *A Tutorial on the Cross-Entropy Method*. Annals of Operations Research, 134(1), 19-67. [doi:10.1007/s10479-005-5724-z](https://doi.org/10.1007/s10479-005-5724-z)
- Henderson, P., Islam, R., Bachman, P., Pineau, J., Precup, D. and Meger, D. (2018). *Deep Reinforcement Learning that Matters*. AAAI 2018. [arXiv:1709.06560](https://arxiv.org/abs/1709.06560)
- Kaelbling, L. P., Littman, M. L. and Cassandra, A. R. (1998). *Planning and acting in partially observable stochastic domains*. Artificial Intelligence, 101(1-2), 99-134. [doi:10.1016/S0004-3702(98)00023-X](https://doi.org/10.1016/S0004-3702%2898%2900023-X)
- Mnih, V. et al. (2015). *Human-level control through deep reinforcement learning*. Nature, 518, 529-533. [doi:10.1038/nature14236](https://doi.org/10.1038/nature14236)
- Mnih, V. et al. (2016). *Asynchronous Methods for Deep Reinforcement Learning*. ICML 2016. [arXiv:1602.01783](https://arxiv.org/abs/1602.01783)
- Ng, A. Y., Harada, D. and Russell, S. (1999). *Policy invariance under reward transformations: Theory and application to reward shaping*. ICML 1999, 278-287. [PDF](https://people.eecs.berkeley.edu/~pabbeel/cs287-fa09/readings/NgHaradaRussell-shaping-ICML1999.pdf)
- Pardo, F., Tavakoli, A., Levdik, V. and Kormushev, P. (2018). *Time Limits in Reinforcement Learning*. ICML 2018, PMLR 80, 4042-4051. [arXiv:1712.00378](https://arxiv.org/abs/1712.00378)
- Raffin, A., Hill, A., Gleave, A., Kanervisto, A., Ernestus, M. and Dormann, N. (2021). *Stable-Baselines3: Reliable Reinforcement Learning Implementations*. Journal of Machine Learning Research, 22(268), 1-8. [jmlr.org](https://jmlr.org/papers/v22/20-1364.html)
- Schulman, J., Moritz, P., Levine, S., Jordan, M. and Abbeel, P. (2016). *High-Dimensional Continuous Control Using Generalized Advantage Estimation*. ICLR 2016. [arXiv:1506.02438](https://arxiv.org/abs/1506.02438)
- Schulman, J., Wolski, F., Dhariwal, P., Radford, A. and Klimov, O. (2017). *Proximal Policy Optimization Algorithms*. [arXiv:1707.06347](https://arxiv.org/abs/1707.06347)
- Sutton, R. S. and Barto, A. G. (2018). *Reinforcement Learning: An Introduction* (2nd ed.). MIT Press. [Official site](http://incompleteideas.net/book/the-book-2nd.html)
- Sutton, R. S., McAllester, D., Singh, S. and Mansour, Y. (2000). *Policy Gradient Methods for Reinforcement Learning with Function Approximation*. Advances in Neural Information Processing Systems 12 (NIPS 1999), 1057-1063. [proceedings.neurips.cc](https://proceedings.neurips.cc/paper/1999/hash/464d828b85b0bed98e80ade0a5c43b0f-Abstract.html)
- van Hasselt, H., Guez, A. and Silver, D. (2016). *Deep Reinforcement Learning with Double Q-learning*. AAAI 2016. [arXiv:1509.06461](https://arxiv.org/abs/1509.06461)
- Watkins, C. J. C. H. and Dayan, P. (1992). *Q-learning*. Machine Learning, 8, 279-292. [doi:10.1007/BF00992698](https://doi.org/10.1007/BF00992698)
- Williams, R. J. (1992). *Simple statistical gradient-following algorithms for connectionist reinforcement learning*. Machine Learning, 8, 229-256. [doi:10.1007/BF00992696](https://doi.org/10.1007/BF00992696)
