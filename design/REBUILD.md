# The rebuild: how the direction was chosen

The first version was six robots scoring points in one glasshouse. This page says why it was replaced, which directions were argued, and what survived.

## What was wrong with version one

Measured over twelve matches between its own bots at the middle setting, before anything was changed (`tools/match.mjs`, 27 December 2026).

| What | Measured | Why it hurts |
| --- | --- | --- |
| Time robots spend in the air | 87% | Everybody floats. The floor, the ledges and the map hardly matter. |
| Median time from first hit to knockout | 4.8 s, one in five over 9.8 s | Hits do not feel like they decide anything. |
| Maps | 1 | The second match looks like the first. |
| Cost of losing a fight | 1.6 s wait, then a full new body | Nothing is at stake, so nothing is a thrill. |
| What changes during a match | One gun gets stronger, twice | No story to tell afterwards. |
| Rival on the screen | 66% of the time | A third of a short match is looking for somebody. |

What was good stays: no install, no account, works offline, two thumbs, friend by link, everything drawn and played by code, a simulation that can be replayed from a seed.

## What Bullet League teaches

Praised by players and reviewers: quick to learn, building your own footing in mid air, flying on the kick of a gun, matches that end. Disliked: obvious bots, stat upgrades for sale, a sniper that shoots through walls, slow looting, nothing new to do after a while. (App Store reviews, digit.in, multiplayer.it, touchtapplay, nerdstash, read 27 December 2026.)

We take the genre lessons only. No names, art, levels or characters.

## Four directions, argued both ways

**A. Keep the points match and polish it.**
For: cheapest, and the code is sound. Against: polish does not add stakes. Every complaint above except the floating survives. *Killed.*

**B. Bullet League again: 32 robots, wide island, shrinking circle, cubes.**
For: a proven loop. Against: a wide map on a small screen means a minute of looting before the first fight. A circle is hard to see from the side. Cubes need a third thumb. Dying early costs minutes. And it would be a copy. *Killed. One life and a closing world survive.*

**C. Short rounds with a card picked between them.**
For: builds stack into absurd things, and that is what players of such games praise most. Against: a menu every 30 seconds stops the fight, waiting for others to pick is dead time, and it is best with exactly two people. *Killed as a structure. Builds that stack survive.*

**D. The heap. A mountain of scrap stands in a lake of molten tin, and the tin rises.**
For: everyone reads "up is safe" at once, without a map or a circle. The mountain is narrower at the top, so the world closes in by itself and the last fight happens on one roof. Knockback matters, because below you is melt. Against, and the answers:

| Attack | Answer |
| --- | --- |
| Racing to the top and sitting there wins | The top is bare: guns and crates lie low, near the melt. Bots that climb early are measured against bots that fight. |
| Dying in the first 20 seconds is no fun | Bodies are free for the first minute. After that you have one, or a spare you earned. |
| Falling in is an instant, unfair end | The melt burns a third of your health and throws you back out. The second dip is the one that kills. |
| Every match climbs the same mountain | The heap is built from a seed, new every match. A daily heap is the same for everybody. |

*Survives.*

## Verdict: the heap, and you wear what you beat

Ten robots, one tower, about two minutes, last one standing. The mountain became a tower of storeys while building it: floors read better from the side than slopes, and each storey can have its own colour and character.

**The one idea that is ours: beat a robot and two of its parts pop out, one on each side of you. Step left or step right.** You bolt it on in the middle of the fight, with the thumb you already move with. No menu, no pause. It is visible on your body and it stacks: twin barrels, saws that circle you, a tin bird that shoots, springs that stamp. Stack one high enough and it changes into something with a name. By the last roof everybody is a contraption, and you built yours.

**What Bullet League's building becomes:** one button. On the ground it slams a plate in front of you. In the air it puts one under your feet. Two plates, they come back.

**What keeps the first minute honest:** a crown that moves to whoever beats its owner, and a spare body for beating four.

**Why start another match:** another tower, another build, a stack you have not found yet, rivals that get better when you win, three badges for each robot, today's odd rule, and twenty seconds after losing you are fighting again.

**What we do not do:** no stat upgrades between matches, no homing shots, no slow or poison, no pretend humans. Bots are called bots.

## What a person still has to judge

Automated matches show balance, pace and fairness. They do not show fun. Each release says so.
