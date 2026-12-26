## Actors

What this machine's actors did in the last 20 seconds, from Eta's trace of them.

- **Timeline** has a lane for each actor: the run, its pairs, the pages and Maui's service. A bar is a time it ran on one of the scheduler's threads; marks are when an actor started, ended or linked to another; arrows are messages.
- **Who messages whom** draws each actor once, with an edge for each pair that exchanged messages.

Pairs played on other machines are not shown. Maui traces its actors only while this page is open.
