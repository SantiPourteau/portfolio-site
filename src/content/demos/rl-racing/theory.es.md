---
title: "La teoría detrás de los seis pilotos"
description: "Qué aprende cada uno de los seis métodos y con qué señal, qué se eligió en este proyecto, y qué puede y qué no puede afirmarse de sus resultados."
---

**Qué vas a poder explicar después de leer esto.** Por qué manejar se puede plantear como un proceso de decisión de Markov. Qué distingue a una tabla de Q, una estrategia evolutiva, DQN y PPO. Qué controla el λ de GAE. Por qué se publica la corrida mediana en el último checkpoint. Y qué fallas quedaron sin causa establecida. Los resultados están en el relato; acá está el porqué.

Los recuadros "En este proyecto" contienen lo que se eligió y se midió. Fuera de ellos hay solo teoría general, con ejemplos de números inventados para hacer la cuenta a mano.

## Estado, acción, recompensa

Un auto mira, elige, se mueve y recibe un puntaje. Nadie le dice cuál era la acción correcta: solo cuánto valió lo que pasó.

El lazo se formaliza como un **proceso de decisión de Markov** (MDP): un conjunto de estados $s$, uno de acciones $a$, una transición $P(s' \mid s, a)$ que dice qué estado sigue, una recompensa $r$ y un descuento $\gamma \in [0, 1)$ (Sutton y Barto, 2018). "De Markov" significa que el estado actual alcanza para predecir lo que sigue.

<figure>

![Lazo de control: el piloto elige una de nueve acciones, el simulador la aplica y le devuelve once números cada 50 ms: nueve distancias al borde en ángulos de -90 a 90 grados, la velocidad y si está en el asfalto. La recompensa vuelve por una línea aparte, solo para entrenar.](./theory-figures/loop.es.svg)

<figcaption>

El piloto maneja solo con esos once números. La recompensa se usa para entrenar, no para manejar.

</figcaption>
</figure>

<aside class="project-note">

**En este proyecto**

El simulador guarda posición, rumbo y velocidad. El piloto recibe once números: nueve distancias a los bordes, la velocidad y una bandera de asfalto. No ve su posición, su rumbo absoluto, el tiempo ni la línea de meta. Elige una de nueve acciones (tres de volante por tres de pedales) cada 50 ms. La transición es determinista: el azar del entrenamiento está en la inicialización, las largadas, la exploración y el muestreo. Los documentos no justifican esos ángulos, esa frecuencia ni ese conjunto de acciones.

</aside>

<!-- fuente: src/rl_racing/physics.py:3-32,46-53 / sim.py:246-256 / params.json:2-13 / HANDOFF.md:962-966 / hoja de hechos, secciones 1, 8.7 y 8.10 -->

El diseño de la recompensa y sus cinco versiones están en [el relato](/es/demos/rl-racing/#account).

## Seis métodos, una escalera

Dos preguntas ordenan los métodos: qué se aprende y con qué señal.

<figure>

![Escalera de seis peldaños, de abajo hacia arriba: aleatorio, heurística, Q-learning, ES (1+31), DQN y PPO. Cada peldaño dice qué se aprende y con qué señal. Q-learning, DQN y PPO están resaltados porque estiman valores.](./theory-figures/ladder.es.svg)

<figcaption>

Qué aprende cada método y con qué señal. El orden es conceptual, no de resultados.

</figcaption>
</figure>

### Aleatorio y heurística: sin aprendizaje

Una política al azar mide cuánto se consigue sin saber nada. Una regla escrita a mano, cuánto se consigue sin datos.

Por ejemplo, para poder detenerse en $d$ metros con desaceleración $b$, la velocidad máxima es $v = \sqrt{2\,b\,d}$.

<aside class="project-note">

**En este proyecto**

El aleatorio sortea una de las nueve acciones con igual probabilidad. La heurística dobla hacia el lado con más lugar y usa esa regla de frenado, con el 80 % del freno del auto y 3 m de margen. Sus constantes se eligieron con 16 evaluaciones a mano sobre la misma pista.

</aside>

<!-- fuente: methods/random.py:21-33 / methods/heuristic.py:1-15,59-77 -->

### Q-learning tabular: una planilla de valores

Una planilla tiene una fila por situación y una columna por acción. Cada celda estima $Q(s,a)$, el retorno esperado al elegir $a$ en $s$; $Q^*$ es ese valor si después se elige siempre lo mejor. Después de cada paso se corrige una celda hacia lo que acaba de pasar.

Ejemplo: la celda vale 10, se recibe $r = 0{,}6$ y la mejor celda de la fila siguiente vale 10. El objetivo es $0{,}6 + 0{,}99 \cdot 10 = 10{,}5$. Con tasa $\alpha = 0{,}1$, la celda pasa a $10 + 0{,}1 \cdot 0{,}5 = 10{,}05$.

La diferencia entre objetivo y estimación es el **error de diferencia temporal** (TD). La regla es (Watkins y Dayan, 1992):

$$Q(s,a) \leftarrow Q(s,a) + \alpha\,\big[r + \gamma \max_{a'} Q(s',a') - Q(s,a)\big]$$

Es un método ***off-policy***: aprende el valor de elegir siempre lo mejor aunque los datos vengan de una conducta exploratoria. Converge a $Q^*$ si cada par estado-acción se visita sin límite, la tabla representa el estado y $\alpha$ decrece de forma adecuada (Watkins y Dayan, 1992).

Las entradas continuas se cortan en intervalos. Con pocos intervalos se mezclan situaciones distintas; con muchos, casi todas las filas quedan sin visitar.

La **inicialización optimista** arranca la tabla por encima de los valores posibles. Lo probado baja, lo no probado parece mejor y se explora (Sutton y Barto, 2018).

<aside class="project-note">

**En este proyecto**

Se usan tres rayos y la velocidad, en cinco intervalos cada uno, y la bandera: $5^3 \cdot 5 \cdot 2 = 1.250$ estados. Con cinco rayos eran 31.250 y se visitaban unos 320. Las corridas oficiales visitaron entre 294 y 376. Con $\alpha$ constante y estados agrupados, el teorema de convergencia no se aplica tal cual.

La tabla arranca en 10. El código lo llama "optimista", pero **10 no es una cota superior**. Equivale a cobrar 0,1 por paso para siempre, y la heurística promedia $678/1200 \approx 0{,}57$, más de 50 en valor descontado. Al principio, una acción que paga menos de 0,1 baja y cede el lugar a las no probadas; una que paga más sube y se repite.

</aside>

<!-- fuente: methods/qlearning.py:3-7,27-44,76-78,100-134 / HANDOFF.md:1171,1540-1542 / docs/results/official_runs/qlearning/seed*/metrics.jsonl / 0,1 por paso, 0,57 y 57: derivados -->

### Búsqueda sin gradiente: una estrategia evolutiva

Se copia el piloto actual con pequeñas variaciones al azar en sus pesos, se hace manejar a todos y se conserva el mejor. Alcanza con el puntaje final.

Ejemplo con un solo peso. El padre vale 0,1 y suma 210 puntos; tres hijos valen 0,3, −0,2 y 0,6, y suman 230, 195 y 40. El nuevo padre es 0,3.

Eso es una **estrategia evolutiva** $(1+\lambda_{\text{ES}})$: un padre $\theta$ y $\lambda_{\text{ES}}$ hijos que compiten juntos (Beyer y Schwefel, 2002):

$$\theta_i = \theta + \sigma\,\varepsilon_i, \quad \varepsilon_i \sim \mathcal{N}(0, I), \qquad \theta \leftarrow \arg\max_{\vartheta \in \{\theta,\, \theta_1, \dots, \theta_{\lambda_{\text{ES}}}\}} f(\vartheta)$$

El signo "+" indica que el padre compite. Con una evaluación $f$ determinista, el mejor puntaje nunca baja; el riesgo es estancarse (Beyer y Schwefel, 2002).

El **método de entropía cruzada** (CEM) hace otra cosa: toma un grupo de élite y ajusta con él los parámetros de una distribución de muestreo (de Boer et al., 2005). Con las dos mejores muestras del ejemplo, una gaussiana tendría media 0,2 y desvío 0,1. La próxima generación buscaría en otro lugar **y con otra amplitud**.

<aside class="project-note">

**En este proyecto**

El método empezó como CEM y en el código todavía se llama `cem`. El ajuste terminó en un solo élite. Con uno no hay dispersión que estimar: la media salta al mejor y $\sigma$ queda fijo en 0,2 desde la primera actualización. Por eso se publica como ES (1+λ), con $\lambda_{\text{ES}} = 31$. Con varios élites y un desvío calculado a partir de ellos, sería CEM.

Cada miembro maneja un episodio de 60 s desde un único punto de largada, y su puntaje es la suma de recompensas. Una generación cuesta $32 \cdot 1.200 = 38.400$ pasos: 52 actualizaciones en todo el presupuesto. Una regla que adapta $\sigma$ se probó y no se eligió; cinco semillas no separan esas configuraciones.

</aside>

<!-- fuente: methods/cem.py:9-19,62-90,156-198,273-274,315-327 / HANDOFF.md:549-569,907-935 -->

### DQN: la planilla se vuelve una red

Una planilla no sabe que 7,9 m y 8,1 m se parecen. Una red puede generalizar: recibe la observación y devuelve un valor por acción. A cambio, corregir una situación modifica otras.

Aproximar con una red, hacer **bootstrap** (completar el retorno con un valor estimado) y aprender *off-policy* puede volver inestable el aprendizaje. Sutton y Barto (2018, sección 11.3) llaman a esa combinación la "tríada mortal". Contra la inestabilidad, DQN agrega dos piezas (Mnih et al., 2015):

- **Memoria de repetición** (*replay*). Las transiciones se guardan y se entrena con muestras al azar. Rompe la correlación entre pasos consecutivos y reutiliza datos.
- **Red objetivo.** El objetivo se calcula con una copia $\bar\theta$ que se actualiza cada tanto, para no perseguir un blanco móvil.

Al calcular el objetivo, un corte por tiempo no es un final. En un estado **terminal** no corresponde hacer bootstrap, porque el futuro vale cero. En un **truncamiento** sí, cuando el límite de tiempo es una comodidad del entrenamiento y no parte de la tarea (Pardo et al., 2018).

<aside class="project-note">

**En este proyecto**

No hay estados terminales: ni salir del asfalto ni cruzar la meta terminan el episodio. Los tres métodos que estiman valores hacen siempre bootstrap, desde la observación previa al reinicio. Los episodios duran 60 s, salvo en PPO, que entrena con 10 s.

</aside>

<!-- fuente: env.py:17,80 / methods/qlearning.py:115-120 / methods/dqn.py:10-15 / methods/ppo.py:9-13,60-62 / HANDOFF.md:959-966,1576-1577 -->

La pérdida de **Huber** es cuadrática para errores chicos y lineal para grandes. Con umbral 1, un error de 5 cuesta 4,5 y no 12,5: un objetivo extremo no domina el lote.

**Double DQN** ataca otro problema. Dos acciones valen 10, y cada estimación se equivoca en +1 o −1 con igual probabilidad. El máximo de las dos promedia $(11 + 11 + 11 + 9)/4 = 10{,}5$: tomar el máximo de estimaciones ruidosas infla el valor. La corrección es elegir con una red y evaluar con otra (van Hasselt et al., 2016):

$$y = r + \gamma\, Q_{\bar\theta}\big(s',\, \arg\max_{a'} Q_\theta(s',a')\big)$$

<aside class="project-note">

**En este proyecto**

La red tiene dos capas de 128 unidades. La memoria guarda 200.000 transiciones, los lotes son de 256 y la copia objetivo se renueva cada 10.000 pasos. El ajuste adoptó, por puntaje y no por diagnóstico, Double DQN, tasa de aprendizaje decreciente, copias más espaciadas y recorte de gradiente.

Q-learning, DQN y PPO usan $\gamma = 0{,}99$: 100 decisiones, o 5 s de horizonte efectivo. La estrategia evolutiva suma sin descontar.

**No se midió sobreestimación ni se hizo ablación.** La única comparación pareja de Double DQN es de una semilla a 500.000 pasos: 1.151 m sin y 1.142 m con. Nada muestra que ayude acá. El contraste con Stable-Baselines3 (Raffin et al., 2021) se hizo con esa opción apagada, así que no cubre la variante publicada.

</aside>

<!-- fuente: methods/dqn.py:33-54,108-138,223-245 / methods/qlearning.py:30 / methods/ppo.py:54 / methods/cem.py:294-315 / 5 s: derivado / HANDOFF.md:704-718,1109-1118,1543-1548 -->

### Gradiente de política: de REINFORCE a PPO

Se ajusta directamente la política $\pi(a \mid s)$, la probabilidad de elegir cada acción: más probabilidad a lo que salió mejor de lo esperado, menos a lo que salió peor.

Ejemplo: "acelerar" tiene probabilidad 0,6 y el retorno fue 3. Con una política *softmax*, la derivada de $\log \pi$ respecto del puntaje interno (*logit*) de esa acción es $1 - 0{,}6 = 0{,}4$. Con paso 0,1, el puntaje sube $0{,}1 \cdot 3 \cdot 0{,}4 = 0{,}12$. Pero si lo habitual en esa situación era 4, acelerar salió **peor**. Restar esa referencia cambia el signo: $0{,}1 \cdot (3-4) \cdot 0{,}4 = -0{,}04$.

El **teorema del gradiente de política** dice que no hace falta derivar el entorno (Sutton et al., 2000):

$$\nabla_\theta J(\theta) \propto \mathbb{E}_{\pi_\theta}\big[\nabla_\theta \log \pi_\theta(a \mid s)\; Q^{\pi_\theta}(s,a)\big]$$

**REINFORCE** usa el retorno observado en lugar de $Q$ y admite restar una **línea de base** que no dependa de la acción, sin introducir sesgo (Williams, 1992). Con $V(s)$, el retorno esperado desde $s$, como línea de base, lo que multiplica es una estimación de la **ventaja** $A = Q - V$. Cuando una segunda red aprende $V$ y se la usa para hacer bootstrap, el esquema se llama **actor-crítico**.

Queda un problema: tras un paso grande, los datos dejan de representar a la política. **PPO** reutiliza cada tanda varias veces, pero quita el incentivo a alejarse. Compara probabilidades nueva y vieja, $\rho = \pi_\theta(a \mid s)/\pi_{\text{vieja}}(a \mid s)$, y recorta (Schulman et al., 2017):

$$L^{\text{clip}} = \mathbb{E}\big[\min\big(\rho\, A,\; \operatorname{clip}(\rho,\, 1-\epsilon,\, 1+\epsilon)\, A\big)\big]$$

Ejemplo con $\epsilon = 0{,}2$: la probabilidad pasó de 0,4 a 0,6, y $\rho = 1{,}5$. Con ventaja +2, el objetivo es $\min(3;\ 2{,}4) = 2{,}4$: la curva es plana y ya no hay premio por subir más. Con ventaja −2, es $\min(-3;\ -2{,}4) = -3$: el recorte no actúa y el gradiente sigue empujando a corregir. El recorte quita incentivos; no garantiza cercanía.

<figure>

![Dos gráficos del objetivo recortado según el cociente entre la probabilidad nueva y la vieja. Arriba, con ventaja +2, crece hasta 1,2 y queda plano en 2,4. Abajo, con ventaja -2, es plano en -1,6 hasta 0,8 y después baja; en 1,5 vale -3.](./theory-figures/clip.es.svg)

<figcaption>

Objetivo de una muestra con ventaja +2 (arriba) y −2 (abajo); la banda va de $1-\epsilon$ a $1+\epsilon$. Se aplana solo el lado donde seguir alejándose mejoraría el objetivo.

</figcaption>
</figure>

<aside class="project-note">

**En este proyecto**

Actor y crítico son redes separadas de dos capas de 64 unidades. Cada actualización junta 16.384 transiciones de 8 autos y las recorre 10 veces en lotes de 64: 2.560 pasos de gradiente. El recorte es 0,2 y nunca se varió. Al evaluar se toma la acción más probable. El ajuste cambió dos cosas sobre los valores por defecto de Stable-Baselines3: tasa decreciente y bonus de entropía.

</aside>

<!-- fuente: methods/ppo.py:35-64,111-128,151-185 / HANDOFF.md:971-980 / docs/results/tuning.md:36-53 -->

### Ventaja y GAE

La ventaja se estima. Se puede confiar en el crítico tras un paso, o esperar muchas recompensas. Lo primero hereda los errores del crítico (**sesgo**). Lo segundo acumula el azar de todo lo que pasó después (**varianza**).

Ejemplo: tres pasos con recompensas 0,5, 0,8 y −1,5 (el auto avanza bien y termina en el pasto), y un crítico que estima 2, 1,8, 1 y 1,2 para las cuatro situaciones. El error TD de cada paso es $\delta_t = r_t + \gamma V(s_{t+1}) - V(s_t)$, y con $\gamma = 0{,}99$ da:

- $\delta_0 = 0{,}5 + 0{,}99 \cdot 1{,}8 - 2 = 0{,}282$
- $\delta_1 = 0{,}8 + 0{,}99 \cdot 1 - 1{,}8 = -0{,}010$
- $\delta_2 = -1{,}5 + 0{,}99 \cdot 1{,}2 - 1 = -1{,}312$

La **estimación generalizada de la ventaja** (GAE) los suma con peso decreciente (Schulman et al., 2016):

$$\hat{A}_t = \sum_{l \ge 0} (\gamma\lambda)^l\, \delta_{t+l} = \delta_t + \gamma\lambda\, \hat{A}_{t+1}$$

Con $\lambda = 0{,}95$, $\gamma\lambda = 0{,}9405$. De atrás para adelante: $\hat{A}_2 = -1{,}312$, $\hat{A}_1 \approx -1{,}244$ y $\hat{A}_0 \approx -0{,}888$. Con un solo paso, la primera acción parecía buena (+0,282). GAE le transfiere parte de la salida al pasto.

Los extremos aclaran el parámetro. $\lambda = 0$ deja solo $\delta_t$: menos varianza y más sesgo si el crítico se equivoca. $\lambda = 1$ usa todas las recompensas disponibles: aquí, −1,014, con más varianza.

<aside class="project-note">

**En este proyecto**

PPO usa $\gamma = 0{,}99$ y $\lambda = 0{,}95$. **El $\lambda$ de GAE nunca se varió**: no hay medición de su efecto acá. En un corte por tiempo, el último paso hace bootstrap y la suma no cruza al episodio siguiente. Las ventajas se normalizan por lote.

</aside>

<!-- fuente: methods/ppo.py:54-55,67-94,165-166,268 / docs/results/tuning.md:36-53 / hoja de hechos, sección 8.2 -->

### Exploración

Un piloto que siempre repite lo mejor que conoce no descubre una frenada mejor. Hay que inyectar azar, y dónde se inyecta distingue a los métodos.

- **En la acción, a ciegas.** Con $\varepsilon$-*greedy* se elige al azar con probabilidad $\varepsilon$ y lo mejor conocido el resto de las veces.
- **En la acción, según la política.** Una política estocástica explora al muestrear. Un **bonus de entropía** premia no concentrarse demasiado pronto (Mnih et al., 2016).
- **En los parámetros.** Se perturba el piloto entero y se lo deja manejar sin azar. La variación es coherente todo el episodio, pero da un solo número por prueba.

<aside class="project-note">

**En este proyecto**

Q-learning y DQN bajan $\varepsilon$ en línea recta de 1 a 0,05 durante los primeros 400.000 pasos. PPO muestrea de su política, con un bonus de peso 0,01. La ES perturba los pesos con $\sigma = 0{,}2$, tras una primera generación con 1. Q-learning, DQN y PPO largan además desde puntos al azar de la pista. La ES entrena siempre desde el mismo.

</aside>

<!-- fuente: methods/qlearning.py:31-33,93-97,197-201 / methods/dqn.py:47-49,207-210 / methods/ppo.py:57,172,242 / methods/cem.py:79-86,273 / track.py:262-269 -->

## Semillas y protocolo

La semilla fija el azar del entrenamiento. Cambiarla deja intacto el método y puede cambiar el resultado. Henderson et al. (2018) dividieron diez corridas idénticas salvo por la semilla en dos grupos de cinco, y obtuvieron curvas estadísticamente distintas. Con pocas corridas conviene mostrar la incertidumbre (Agarwal et al., 2021).

Cuando se elige la mejor corrida, checkpoint o configuración con la misma medida que después se informa, el resultado sale optimista (Cawley y Talbot, 2010). Es seleccionar sobre el test.

La mediana tiene otra ventaja si algunas corridas dan un tiempo y otras no terminan. Alcanza con ordenarlas, sin promediar segundos con metros.

Si un método completa la vuelta $k$ veces en $n$ corridas independientes, el intervalo de Clopper y Pearson (1934) reúne las probabilidades que no quedan descartadas por lo observado. Con $n$ chico es ancho.

<aside class="project-note">

**En este proyecto**

Se publica la corrida **mediana** de cinco, en el **último** checkpoint. La evaluación es un solo episodio determinista: elegir con él el mejor checkpoint sería seleccionar sobre el test. Para la mediana, los documentos solo dicen que no debe ser la mejor; el argumento del orden es de esta página.

Las semillas de ajuste nunca son las oficiales. Hubo dos rondas porque la ES se volvió a ajustar **después** de ver sus semillas oficiales, que ya no servían para probarla. La segunda usó semillas nuevas para los seis métodos.

Cinco semillas dan un **rango** observado, no un intervalo de confianza. En treinta semillas adicionales, solo para la ES y fuera de la tabla, 14 completaron la vuelta: 47 %, con intervalo de 95 % de 28 % a 66 %. Si la tasa real fuera $14/30$, sacar 4 o más de 5 ocurriría cerca del 15 % de las veces, y exactamente 2 de 5, el 33 %. El 4 de 5 del ajuste y el 2 de 5 oficial no se contradicen. Por tasa de vuelta, cinco semillas tampoco separan a la ES de PPO ($p = 0{,}17$).

</aside>

<!-- fuente: HANDOFF.md:435-445,499-501,749-751,860-876,948-951,1039-1042 / README.md:192 / evaluate.py:1-6,57-89 / docs/results/cem_supplementary.md / 15 % y 33 %: derivados con la binomial -->

## Lo que falló, visto desde la teoría

La teoría ofrece candidatos. Establecer una causa exige cambiar una cosa y medir.

<aside class="project-note">

**En este proyecto**

- **DQN no se asienta.** Sus cinco semillas terminan más lentas que su propio mejor checkpoint. Hay sospechosos teóricos: objetivos móviles, la tríada, sobreestimación, datos que cambian con la política. No se registraron valores Q ni se probó ninguno. **Causa no establecida.**
- **PPO se estancó con su primera configuración.** Hacía 64 pasos de gradiente por actualización; con los valores por defecto de la biblioteca de referencia pasó a 2.560 y completó la vuelta. En 300.000 pasos de entorno son unos 2.300 contra 47.000. Es la causa probable, pero cambiaron cinco valores a la vez. Fue la configuración y no un defecto que impidiera aprender; **cuál de los cinco, no se aisló**.
- **La ES es frágil.** Hay dos tipos de falla. En uno la búsqueda se estanca: 11 de las 16 fallas en treinta semillas. La teoría advierte ese riesgo en la selección "+", pero **por qué se traba acá no está establecido**. En el otro, la política anda desde su largada y falla desde la oficial, 2 m más adelante: 4 de 16. Se optimizó una sola corrida, casi la que se juzga. La restante recorre la distancia, pero no logra una vuelta válida.

</aside>

<!-- fuente: HANDOFF.md:722-745,1195-1207,1260-1280,1543-1548 (DQN y PPO) / HANDOFF.md:491-547 (ES) / 2.300 y 47.000: derivados, coherentes con "20 times more gradient steps", HANDOFF.md:1537-1539 -->

## Lo que este proyecto no puede respaldar

<aside class="project-note">

**En este proyecto**

Preguntas que quedan sin respuesta medida:

- **Qué componente ayuda.** No hay ablaciones de Double DQN, tasa decreciente, recortes, entropía, GAE ni épocas. El ajuste comparó configuraciones con pocas semillas.
- **Generalización.** Hay una sola pista y una sola largada de evaluación.
- **Eficiencia de muestras.** Hay curvas por checkpoint, no un análisis.
- **Cuán lejos está el óptimo.** No hay cota de la mejor vuelta posible.
- **Recompensas 1 a 3** (ver [el relato](/es/demos/rl-racing/#account)). Sobrevive su descripción, no su código ni corridas identificables.
- **Equivalencia con la biblioteca de referencia.** El criterio era laxo: detectaría una implementación que no aprende.
- **Igualdad de esfuerzo.** La ES tuvo 34 configuraciones; los otros tres métodos que aprenden, 14 cada uno.
- **Lo que no se probó.** Observaciones apiladas, redes recurrentes, acciones continuas, SAC.

</aside>

<!-- fuente: hoja de hechos, sección 8 / HANDOFF.md:567-569,1411-1412,1516-1523 -->

## Referencias

- Agarwal, R., Schwarzer, M., Castro, P. S., Courville, A. y Bellemare, M. G. (2021). *Deep Reinforcement Learning at the Edge of the Statistical Precipice*. NeurIPS 2021. [arXiv:2108.13264](https://arxiv.org/abs/2108.13264)
- Beyer, H.-G. y Schwefel, H.-P. (2002). *Evolution strategies: A comprehensive introduction*. Natural Computing, 1(1), 3-52. [doi:10.1023/A:1015059928466](https://doi.org/10.1023/A:1015059928466)
- Cawley, G. C. y Talbot, N. L. C. (2010). *On Over-fitting in Model Selection and Subsequent Selection Bias in Performance Evaluation*. Journal of Machine Learning Research, 11, 2079-2107. [jmlr.org](https://www.jmlr.org/papers/v11/cawley10a.html)
- Clopper, C. J. y Pearson, E. S. (1934). *The Use of Confidence or Fiducial Limits Illustrated in the Case of the Binomial*. Biometrika, 26(4), 404-413. [doi:10.1093/biomet/26.4.404](https://doi.org/10.1093/biomet/26.4.404)
- de Boer, P.-T., Kroese, D. P., Mannor, S. y Rubinstein, R. Y. (2005). *A Tutorial on the Cross-Entropy Method*. Annals of Operations Research, 134(1), 19-67. [doi:10.1007/s10479-005-5724-z](https://doi.org/10.1007/s10479-005-5724-z)
- Henderson, P., Islam, R., Bachman, P., Pineau, J., Precup, D. y Meger, D. (2018). *Deep Reinforcement Learning that Matters*. AAAI 2018. [arXiv:1709.06560](https://arxiv.org/abs/1709.06560)
- Mnih, V. et al. (2015). *Human-level control through deep reinforcement learning*. Nature, 518, 529-533. [doi:10.1038/nature14236](https://doi.org/10.1038/nature14236)
- Mnih, V. et al. (2016). *Asynchronous Methods for Deep Reinforcement Learning*. ICML 2016. [arXiv:1602.01783](https://arxiv.org/abs/1602.01783)
- Pardo, F., Tavakoli, A., Levdik, V. y Kormushev, P. (2018). *Time Limits in Reinforcement Learning*. ICML 2018, PMLR 80, 4042-4051. [arXiv:1712.00378](https://arxiv.org/abs/1712.00378)
- Raffin, A., Hill, A., Gleave, A., Kanervisto, A., Ernestus, M. y Dormann, N. (2021). *Stable-Baselines3: Reliable Reinforcement Learning Implementations*. Journal of Machine Learning Research, 22(268), 1-8. [jmlr.org](https://jmlr.org/papers/v22/20-1364.html)
- Schulman, J., Moritz, P., Levine, S., Jordan, M. y Abbeel, P. (2016). *High-Dimensional Continuous Control Using Generalized Advantage Estimation*. ICLR 2016. [arXiv:1506.02438](https://arxiv.org/abs/1506.02438)
- Schulman, J., Wolski, F., Dhariwal, P., Radford, A. y Klimov, O. (2017). *Proximal Policy Optimization Algorithms*. [arXiv:1707.06347](https://arxiv.org/abs/1707.06347)
- Sutton, R. S. y Barto, A. G. (2018). *Reinforcement Learning: An Introduction* (2.ª ed.). MIT Press. [Sitio oficial](http://incompleteideas.net/book/the-book-2nd.html)
- Sutton, R. S., McAllester, D., Singh, S. y Mansour, Y. (2000). *Policy Gradient Methods for Reinforcement Learning with Function Approximation*. Advances in Neural Information Processing Systems 12 (NIPS 1999), 1057-1063. [proceedings.neurips.cc](https://proceedings.neurips.cc/paper/1999/hash/464d828b85b0bed98e80ade0a5c43b0f-Abstract.html)
- van Hasselt, H., Guez, A. y Silver, D. (2016). *Deep Reinforcement Learning with Double Q-learning*. AAAI 2016. [arXiv:1509.06461](https://arxiv.org/abs/1509.06461)
- Watkins, C. J. C. H. y Dayan, P. (1992). *Q-learning*. Machine Learning, 8, 279-292. [doi:10.1007/BF00992698](https://doi.org/10.1007/BF00992698)
- Williams, R. J. (1992). *Simple statistical gradient-following algorithms for connectionist reinforcement learning*. Machine Learning, 8, 229-256. [doi:10.1007/BF00992696](https://doi.org/10.1007/BF00992696)
