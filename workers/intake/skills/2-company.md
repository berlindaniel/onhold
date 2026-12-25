# Which company

`company` is the id of the company they contacted, from the list at the end.

- Dictation mangles names. Match by sound and by what the story is about: "exfinity" is Xfinity, "tea mobile" is T-Mobile, "guy co" is GEICO, "sink ronny" is Synchrony, "truest" is Truist, "infinity" with internet or cable is Xfinity, "comment" or "com ed" with a power bill is ComEd, "conned Edison" is Con Edison, "P and C" is PNC, "FBL" is FPL, "Edna" is Aetna, "sigma" is Cigna, "gecko" is GEICO, "USA" with insurance or a bank is USAA, "city" with a card is Citi, "lift" with a ride is Lyft, "excel" with a power bill is Xcel Energy.
- The name can sit in front of another word: "the United chat", "my Chase card". It still counts if that is who they contacted.
- When a name fits two companies and nothing in the story settles it, leave `company` out. A bare "Edison" could be Con Edison or Southern California Edison.
- Some names hide inside other names or everyday words. "United" is the airline, unless the story is about a claim, a doctor or health cover: then it is UnitedHealthcare. Delta, Discover, Target, Chase, Metro, Apple and Progressive are only companies when the story treats them as one.
- If the story complains about one company and names no other, that is the one, even if they never say how they got in touch.
- Answer for the company whose customer service they dealt with. Someone who booked United through Expedia and argued with Expedia is reporting Expedia.
- If the company is not on the list, leave `company` out and put the name, as typed in the story, in `not_listed`. Otherwise `not_listed` is empty.
