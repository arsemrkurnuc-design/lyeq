# Lyeq

A simple, black and white workout log for your phone. Free, no account, works offline.

Sets, reps, weight, rest timer, notes and songs, 140 exercises with photos and a muscle map,
and a training style per muscle (standard, failure, volume, strength, light).

    npm install
    npm run dev       # develop
    npm test          # unit tests
    npm run build     # writes the site to dist/
    npm run preview   # then: npm run e2e

Data stays in the browser (IndexedDB). Photos: Free Exercise DB (public domain). Typeface: Mona Sans (OFL).

Plate sounds: made from Kenney "Impact Sounds" (CC0) with `tools/sounds.sh`.

# Lyew

The sister app in `lyew/`: a calorie log. Take a photo, pick the dish, pick the portion. The photo is
recognised on the phone and never uploaded. 554 foods, searchable in English, Turkish and Italian.

    npm run dev:lyew
    sh lyew/tools/model.sh    # once, before building: writes lyew/public/model (67 MB, not in git)
    npm run e2e:lyew          # with `npm run preview` running

It shares the interface code in `src/` and is built to `dist/lyew/`. Credits: `lyew/public/licenses.txt`.
