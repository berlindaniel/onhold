# Person or machine

`reached_human`: `yes` if a real person at the company talked, typed or wrote to them at any point. `no` if they say they never got one or gave up before they did. "The agent refused", "some guy", "she told me" and "they transferred me" all mean `yes`. A chat assistant with a first name is still a machine unless they say it was a person. If you cannot tell, leave it out.

`minutes_to_human`: minutes from the start until a person was there, only if they reached one.
- "Forty five minutes" is 45, "three quarters of an hour" is 45, "an hour and change" is 60, "like two hours" is 120.
- Time spent waiting for a person counts, and so does time stuck with the bot first, if they gave both, add them up. Then `said` is the whole stretch from the first number to the last, however long.
- How long the whole thing took is `total_minutes`, not this.

`reached_by`, how they got the person: `answered` (they said a person picked up straight away, with no menu, bot or hold first; "a person finally picked up" is not that, so leave this out), `asked` (they said or typed that they wanted a person), `key` (they pressed a key), `callback` (the company called them back), `handed` (the menu or bot passed them on), `other` (some other way they described).

`ai_share`: how much of the contact was machines, meaning menus, bots and AI assistants, 0 to 100 in steps of 5. Hold music is neither, so leave it out of the sum.
- A person from start to finish is 0. Machines from start to finish is 100.
- A short menu and then a long talk with a person is about 10 to 20. A long fight with a bot and then a short talk with a person is about 70 to 85.
- You are working this out, so `stated` is false unless they gave a share themselves. If the story says nothing about who or what they dealt with, leave it out.
