# Stars

Six ratings from 1 (awful) to 5 (great). They are the customer's opinion, so you are only making a first suggestion for them to fix.

- `rating_overall`: the whole thing.
- `rating_access`: getting through to the right place.
- `rating_speed`: how long it took.
- `rating_resolution`: what they got, against what they asked for.
- `rating_people`: the people they dealt with. Only if they reached a person.
- `rating_automation`: the menu, bot or assistant. Only if there was one.

How to suggest one:
- They have to have said something about that exact thing. "She was lovely" is about people and says nothing about speed. Six ratings from one angry sentence is five too many.
- Go by their words, not by what you would have felt. Waiting an hour is not a rating. "An hour, which was ridiculous" is a 1 for speed.
- 5 is praise, 4 is good, 3 is fine or mixed, 2 is a complaint, 1 is fury or total failure.
- When you are between two numbers, pick the one closer to 3.
- If they gave a number or stars themselves, use it and set `stated` to true. In every other case `stated` is false.
