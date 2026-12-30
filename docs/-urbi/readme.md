# urbi

```text
+-----------------------------+
|                             |
|     [insert ascii art]      |
|                             |
+-----------------------------+
```

A map of a city or neighbourhood for casual strollers. Places of little walking interest are blanked out as if they did not exist, like the fog of war in some games.

## concept

* shown: food and drink, shops to browse, culture and sights, places of worship, parks, gardens and playgrounds
* blanked out: everything else (funeral homes, warehouses, government buildings, police stations, fast food, ...)
* roads: only the obvious highways are left out
* low cost first, even if it means a simpler map: free tiles from [OpenFreeMap](https://openfreemap.org), no key
* the list of what is worth a stroll is in `interest.js`, one line per kind of place

* morning and evening maps go by kind of place (cafés and bakeries, then bars and theatres), not by actual opening hours

## open actions

* opening hours: base the morning and evening maps on actual hours. The tiles have none, so this needs another source
