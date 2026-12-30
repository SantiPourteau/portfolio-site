---
title: "The theory behind the six drivers"
description: "What each of the six methods learns and from what signal, and how results are compared when there are few seeds."
---

**What you will be able to explain after reading this.** Why driving can be framed as a Markov decision process. What separates a Q-table, an evolution strategy, DQN and PPO. What the λ in GAE controls. And why it is better to report the median run than the best one. The examples use made-up numbers so that the arithmetic can be done by hand. The project's decisions and results are in [the write-up](/en/demos/rl-racing/#account).

## State, action, reward

A car looks, chooses, moves and receives a score. Nobody tells it which action was the right one, only how much the outcome was worth.

The loop is formalized as a **Markov decision process** (MDP): a set of states $s$, a set of actions $a$, a transition $P(s' \mid s, a)$ that says which state comes next, a reward $r$ and a discount $\gamma \in [0, 1)$ (Sutton and Barto, 2018). "Markov" means that the current state is enough to predict what comes next.

<figure>

![Control loop: the driver picks one of nine actions, the simulator applies it and returns eleven numbers every 50 ms: nine distances to the edge at angles from -90 to 90 degrees, the speed and whether it is on the asphalt. The reward comes back on a separate line, for training only.](./theory-figures/loop.en.svg)

<figcaption>

The demo's configuration: the driver sees only those eleven numbers. The reward is used to train, not to drive.

</figcaption>
</figure>

In the demo, the transition is deterministic.

## Six methods, one ladder

Two questions order the methods: what is learned, and from what signal.

<figure>

![Ladder with six rungs, from bottom to top: random, heuristic, Q-learning, ES (1+31), DQN and PPO. Each rung says what is learned and from what signal. Q-learning, DQN and PPO are highlighted because they estimate values.](./theory-figures/ladder.en.svg)

<figcaption>

What each method learns and the signal it learns from, in the demo's configuration. The order is conceptual, not a ranking of results.

</figcaption>
</figure>

### Random and heuristic: no learning

A random policy measures how much can be achieved knowing nothing. A hand-written rule, how much can be achieved without data.

For example, to be able to stop within $d$ meters with deceleration $b$, the maximum speed is $v = \sqrt{2\,b\,d}$. The demo's heuristic uses that braking rule.

### Tabular Q-learning: a spreadsheet of values

A spreadsheet has one row per situation and one column per action. Each cell estimates $Q(s,a)$, the expected return of choosing $a$ in $s$; $Q^*$ is that value if the best action is always chosen afterwards. After each step, one cell is corrected toward what has just happened.

Example: the cell is worth 10, the reward received is $r = 0.6$ and the best cell in the next row is worth 10. The target is $0.6 + 0.99 \cdot 10 = 10.5$. With learning rate $\alpha = 0.1$, the cell moves to $10 + 0.1 \cdot 0.5 = 10.05$.

The difference between target and estimate is the **temporal-difference error** (TD). The rule is (Watkins and Dayan, 1992):

$$Q(s,a) \leftarrow Q(s,a) + \alpha\,\big[r + \gamma \max_{a'} Q(s',a') - Q(s,a)\big]$$

It is an **off-policy** method: it learns the value of always choosing the best action even though the data come from exploratory behavior. It converges to $Q^*$ if every state-action pair is visited without limit, the table represents the state and $\alpha$ decreases appropriately (Watkins and Dayan, 1992).

Continuous inputs are cut into bins. With few bins, different situations get mixed; with many, almost every row goes unvisited. With a constant $\alpha$ and aggregated states, the convergence theorem does not apply as stated. The demo uses this binned version.

**Optimistic initialization** starts the table above the possible values. What has been tried goes down, what has not been tried looks better, and it gets explored (Sutton and Barto, 2018).

### Gradient-free search: an evolution strategy

The current driver is copied with small random variations in its weights, all the copies drive, and the best one is kept. The final score is enough.

Example with a single weight. The parent is 0.1 and scores 210 points; three children are 0.3, −0.2 and 0.6, and score 230, 195 and 40. The new parent is 0.3.

That is a $(1+\lambda_{\text{ES}})$ **evolution strategy**: one parent $\theta$ and $\lambda_{\text{ES}}$ children competing together (Beyer and Schwefel, 2002):

$$\theta_i = \theta + \sigma\,\varepsilon_i, \quad \varepsilon_i \sim \mathcal{N}(0, I), \qquad \theta \leftarrow \arg\max_{\vartheta \in \{\theta,\, \theta_1, \dots, \theta_{\lambda_{\text{ES}}}\}} f(\vartheta)$$

The "+" sign indicates that the parent competes. With a deterministic evaluation $f$, the best score never goes down; the risk is stagnation (Beyer and Schwefel, 2002).

The **cross-entropy method** (CEM) does something else: it takes an elite group and uses it to fit the parameters of a sampling distribution (de Boer et al., 2005). With the two best samples in the example, a Gaussian would have mean 0.2 and standard deviation 0.1. The next generation would search in a different place **and with a different spread**. With a single elite there is no spread to estimate: the mean jumps to the best. Of the two methods, the demo uses the evolution strategy.

### DQN: the spreadsheet becomes a network

A spreadsheet does not know that 7.9 m and 8.1 m are alike. A network can generalize: it receives the observation and returns one value per action. In exchange, correcting one situation changes others.

Approximating with a network, **bootstrapping** (completing the return with an estimated value) and learning off-policy can make learning unstable. Sutton and Barto (2018, section 11.3) call that combination the "deadly triad". Against the instability, DQN adds two pieces (Mnih et al., 2015):

- **Replay memory.** Transitions are stored and training uses random samples of them. It breaks the correlation between consecutive steps and reuses data.
- **Target network.** The target is computed with a copy $\bar\theta$ that is updated every so often, to avoid chasing a moving target.

When computing the target, a time cutoff is not an ending. In a **terminal** state bootstrapping does not apply, because the future is worth zero. In a **truncation** it does, when the time limit is a training convenience and not part of the task (Pardo et al., 2018).

The **Huber** loss is quadratic for small errors and linear for large ones. With threshold 1, an error of 5 costs 4.5 and not 12.5: one extreme target does not dominate the batch.

**Double DQN** addresses another problem. Two actions are worth 10, and each estimate is off by +1 or −1 with equal probability. The maximum of the two averages $(11 + 11 + 11 + 9)/4 = 10.5$: taking the maximum of noisy estimates inflates the value. The correction is to choose with one network and evaluate with another (van Hasselt et al., 2016):

$$y = r + \gamma\, Q_{\bar\theta}\big(s',\, \arg\max_{a'} Q_\theta(s',a')\big)$$

The demo uses DQN with this correction and treats every episode end as a truncation.

### Policy gradient: from REINFORCE to PPO

The policy $\pi(a \mid s)$, the probability of choosing each action, is adjusted directly: more probability for what turned out better than expected, less for what turned out worse.

Example: "accelerate" has probability 0.6 and the return was 3. With a softmax policy, the derivative of $\log \pi$ with respect to that action's internal score (logit) is $1 - 0.6 = 0.4$. With step size 0.1, the score goes up by $0.1 \cdot 3 \cdot 0.4 = 0.12$. But if the usual return in that situation was 4, accelerating turned out **worse**. Subtracting that reference flips the sign: $0.1 \cdot (3-4) \cdot 0.4 = -0.04$.

The **policy gradient theorem** says that there is no need to differentiate the environment (Sutton et al., 2000):

$$\nabla_\theta J(\theta) \propto \mathbb{E}_{\pi_\theta}\big[\nabla_\theta \log \pi_\theta(a \mid s)\; Q^{\pi_\theta}(s,a)\big]$$

**REINFORCE** uses the observed return in place of $Q$ and allows subtracting a **baseline** that does not depend on the action, without introducing bias (Williams, 1992). With $V(s)$, the expected return from $s$, as the baseline, the multiplier is an estimate of the **advantage** $A = Q - V$. When a second network learns $V$ and is used for bootstrapping, the scheme is called **actor-critic**.

One problem remains: after a large step, the data no longer represent the policy. **PPO** reuses each batch of data several times, but removes the incentive to move away. It compares the new and old probabilities, $\rho = \pi_\theta(a \mid s)/\pi_{\text{old}}(a \mid s)$, and clips (Schulman et al., 2017):

$$L^{\text{clip}} = \mathbb{E}\big[\min\big(\rho\, A,\; \operatorname{clip}(\rho,\, 1-\epsilon,\, 1+\epsilon)\, A\big)\big]$$

Example with $\epsilon = 0.2$: the probability went from 0.4 to 0.6, and $\rho = 1.5$. With advantage +2, the objective is $\min(3;\ 2.4) = 2.4$: the curve is flat and there is no longer a reward for going higher. With advantage −2, it is $\min(-3;\ -2.4) = -3$: the clipping does not act and the gradient keeps pushing toward a correction. Clipping removes incentives; it does not guarantee closeness.

<figure>

![Two plots of the clipped objective against the ratio between the new and the old probability. On top, with advantage +2, it rises until 1.2 and stays flat at 2.4. Below, with advantage -2, it is flat at -1.6 until 0.8 and then falls; at 1.5 it is worth -3.](./theory-figures/clip.en.svg)

<figcaption>

Objective for one sample with advantage +2 (top) and −2 (bottom); the band runs from $1-\epsilon$ to $1+\epsilon$. Only the side where moving further away would improve the objective is flattened.

</figcaption>
</figure>

The demo uses PPO, with actor and critic as separate networks.

### Advantage and GAE

The advantage is estimated. One option is to trust the critic after one step; the other is to wait for many rewards. The first inherits the critic's errors (**bias**). The second accumulates the randomness of everything that happened afterwards (**variance**).

Example: three steps with rewards 0.5, 0.8 and −1.5 (the car makes good progress and ends up on the grass), and a critic that estimates 2, 1.8, 1 and 1.2 for the four situations. The TD error at each step is $\delta_t = r_t + \gamma V(s_{t+1}) - V(s_t)$, and with $\gamma = 0.99$ it gives:

- $\delta_0 = 0.5 + 0.99 \cdot 1.8 - 2 = 0.282$
- $\delta_1 = 0.8 + 0.99 \cdot 1 - 1.8 = -0.010$
- $\delta_2 = -1.5 + 0.99 \cdot 1.2 - 1 = -1.312$

**Generalized advantage estimation** (GAE) adds them up with decreasing weight (Schulman et al., 2016):

$$\hat{A}_t = \sum_{l \ge 0} (\gamma\lambda)^l\, \delta_{t+l} = \delta_t + \gamma\lambda\, \hat{A}_{t+1}$$

With $\lambda = 0.95$, $\gamma\lambda = 0.9405$. Working backwards: $\hat{A}_2 = -1.312$, $\hat{A}_1 \approx -1.244$ and $\hat{A}_0 \approx -0.888$. With a single step, the first action looked good (+0.282). GAE passes part of the exit onto the grass back to it.

The extremes make the parameter clear. $\lambda = 0$ leaves only $\delta_t$: less variance, and more bias if the critic is wrong. $\lambda = 1$ uses all the available rewards: here, −1.014, with more variance.

In the demo, PPO estimates the advantage with GAE.

### Exploration

A driver that always repeats the best it knows does not discover a better braking point. Randomness has to be injected, and where it is injected distinguishes the methods.

- **In the action, blindly.** With $\varepsilon$-greedy, a random action is chosen with probability $\varepsilon$ and the best known one the rest of the time.
- **In the action, according to the policy.** A stochastic policy explores by sampling. An **entropy bonus** rewards not concentrating too early (Mnih et al., 2016).
- **In the parameters.** The whole driver is perturbed and left to drive without randomness. The variation is coherent throughout the episode, but it yields a single number per trial.

The demo uses all three: Q-learning and DQN explore with $\varepsilon$-greedy, PPO samples from its policy with an entropy bonus, and the evolution strategy perturbs the parameters.

## Seeds and protocol

The seed fixes the randomness of training. Changing it leaves the method intact and can change the result. Henderson et al. (2018) split ten runs, identical except for the seed, into two groups of five and obtained statistically different curves. With few runs, the uncertainty should be shown (Agarwal et al., 2021). The range observed across a few seeds is not a confidence interval.

When the best run, checkpoint or configuration is chosen with the same measure that is later reported, the result comes out optimistic (Cawley and Talbot, 2010). That is selection on the test.

Reporting the median run avoids choosing the best one, and has another advantage when some runs give a time and others do not finish. Ordering them is enough, with no averaging of seconds and meters.

If a method completes the lap $k$ times in $n$ independent runs, the Clopper and Pearson (1934) interval collects the probabilities that the observations do not rule out. With small $n$ it is wide.

When something fails, theory offers candidates. Establishing a cause requires changing one thing and measuring.

## References

- Agarwal, R., Schwarzer, M., Castro, P. S., Courville, A. and Bellemare, M. G. (2021). *Deep Reinforcement Learning at the Edge of the Statistical Precipice*. NeurIPS 2021. [arXiv:2108.13264](https://arxiv.org/abs/2108.13264)
- Beyer, H.-G. and Schwefel, H.-P. (2002). *Evolution strategies: A comprehensive introduction*. Natural Computing, 1(1), 3-52. [doi:10.1023/A:1015059928466](https://doi.org/10.1023/A:1015059928466)
- Cawley, G. C. and Talbot, N. L. C. (2010). *On Over-fitting in Model Selection and Subsequent Selection Bias in Performance Evaluation*. Journal of Machine Learning Research, 11, 2079-2107. [jmlr.org](https://www.jmlr.org/papers/v11/cawley10a.html)
- Clopper, C. J. and Pearson, E. S. (1934). *The Use of Confidence or Fiducial Limits Illustrated in the Case of the Binomial*. Biometrika, 26(4), 404-413. [doi:10.1093/biomet/26.4.404](https://doi.org/10.1093/biomet/26.4.404)
- de Boer, P.-T., Kroese, D. P., Mannor, S. and Rubinstein, R. Y. (2005). *A Tutorial on the Cross-Entropy Method*. Annals of Operations Research, 134(1), 19-67. [doi:10.1007/s10479-005-5724-z](https://doi.org/10.1007/s10479-005-5724-z)
- Henderson, P., Islam, R., Bachman, P., Pineau, J., Precup, D. and Meger, D. (2018). *Deep Reinforcement Learning that Matters*. AAAI 2018. [arXiv:1709.06560](https://arxiv.org/abs/1709.06560)
- Mnih, V. et al. (2015). *Human-level control through deep reinforcement learning*. Nature, 518, 529-533. [doi:10.1038/nature14236](https://doi.org/10.1038/nature14236)
- Mnih, V. et al. (2016). *Asynchronous Methods for Deep Reinforcement Learning*. ICML 2016. [arXiv:1602.01783](https://arxiv.org/abs/1602.01783)
- Pardo, F., Tavakoli, A., Levdik, V. and Kormushev, P. (2018). *Time Limits in Reinforcement Learning*. ICML 2018, PMLR 80, 4042-4051. [arXiv:1712.00378](https://arxiv.org/abs/1712.00378)
- Schulman, J., Moritz, P., Levine, S., Jordan, M. and Abbeel, P. (2016). *High-Dimensional Continuous Control Using Generalized Advantage Estimation*. ICLR 2016. [arXiv:1506.02438](https://arxiv.org/abs/1506.02438)
- Schulman, J., Wolski, F., Dhariwal, P., Radford, A. and Klimov, O. (2017). *Proximal Policy Optimization Algorithms*. [arXiv:1707.06347](https://arxiv.org/abs/1707.06347)
- Sutton, R. S. and Barto, A. G. (2018). *Reinforcement Learning: An Introduction* (2nd ed.). MIT Press. [Official site](http://incompleteideas.net/book/the-book-2nd.html)
- Sutton, R. S., McAllester, D., Singh, S. and Mansour, Y. (2000). *Policy Gradient Methods for Reinforcement Learning with Function Approximation*. Advances in Neural Information Processing Systems 12 (NIPS 1999), 1057-1063. [proceedings.neurips.cc](https://proceedings.neurips.cc/paper/1999/hash/464d828b85b0bed98e80ade0a5c43b0f-Abstract.html)
- van Hasselt, H., Guez, A. and Silver, D. (2016). *Deep Reinforcement Learning with Double Q-learning*. AAAI 2016. [arXiv:1509.06461](https://arxiv.org/abs/1509.06461)
- Watkins, C. J. C. H. and Dayan, P. (1992). *Q-learning*. Machine Learning, 8, 279-292. [doi:10.1007/BF00992698](https://doi.org/10.1007/BF00992698)
- Williams, R. J. (1992). *Simple statistical gradient-following algorithms for connectionist reinforcement learning*. Machine Learning, 8, 229-256. [doi:10.1007/BF00992696](https://doi.org/10.1007/BF00992696)
