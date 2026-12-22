# Backend (Supabase)

- `schema.sql`: tabellen, toegangsregels en functies. Plakken in Supabase > SQL Editor > Run. Opnieuw draaien is veilig.
- `rls_test.py` + `stub.sql`: test de toegangsregels op een lokale Postgres (coach, spelers, buitenstaander).

Wat erin zit: teams met een aantal plekken, een unieke sleutel per plek, één toestel per speler
(nieuw toestel neemt over, max. 3 wissels per maand, daarna geeft de coach vrij), coach leest gooien,
workouts, PR's en belasting maar geen check-in of gezondheid, coach logt bullpens en workouts voor een speler,
coach plant workouts en gooidagen.
