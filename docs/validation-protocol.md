# Human validation pilot: protocol

A small pilot to check two things before submission:

1. **Does the judge see what people see?** Agreement between human raters and the judge on what each message did (Cohen's kappa per behaviour).
2. **Does it feel like a real conversation?** Ratings from people who played it.

It is a pilot (about 5 players, 2 raters), so the results are indicative. Report them in the README whatever they show.

## Success criteria (decide before looking at the data)

- Judge vs human kappa of 0.6 or higher ("substantial", Landis & Koch 1977) on the behaviours that occur in at least 10% of messages.
- Judge vs human kappa no more than 0.15 below the rater-vs-rater kappa. Two humans won't agree perfectly either, and that agreement is the ceiling.
- Median realism rating of 4 out of 5 or higher.

## Players (about 5)

- Students who did not help build ActAKT.
- Consent: tell them their messages will be read by two raters and summarised in the project README, with no names. They can stop at any time or ask for their session to be deleted.
- Use the live deployment with the real model, not offline mode.

## Procedure (about 25 minutes per player)

1. Each player plays two characters live: **Chloe** (Easy) and one Hard character (rotate between Tariq, Nadia, Elena and Karim). They write what they would really say; there's no need to be "good".
2. After each session, the player answers the questionnaire below.
3. On the replay screen, press **Download session** and collect the file. It contains the conversation and the judge's labels, but no hidden limits and no names.

### Questionnaire (1 = strongly disagree, 5 = strongly agree)

1. The character reacted the way a real person in that role would.
2. The conversation felt like talking to a person, not a chatbot.
3. The face and silences helped me tell how it was going.
4. The debrief showed me something I would do differently in a real conversation.
5. The OB lens (course concepts) made sense for what I did.
6. Open: what felt fake?

## Rating (2 raters)

1. Put all session files in one folder, then run:
   ```
   npx tsx scripts/validation/make-rating-sheet.ts sessions/ study/
   ```
   This writes `study/rating-sheet.csv` (blind and shuffled) and `study/judge-key.csv` (keep this from the raters).
2. Each rater fills their own copy of `rating-sheet.csv`, putting a 1 for every behaviour the reply clearly shows. They read only "they said" and "user replied", and use the definitions below.
3. Then run:
   ```
   npx tsx scripts/validation/agreement.ts study/judge-key.csv study/rater1.csv study/rater2.csv
   ```

### Behaviour definitions for raters

| Column | Mark 1 when the reply… |
|---|---|
| answers_what_was_asked | directly answers what the character just asked |
| gives_specific_evidence | gives a concrete example, number, result or checkable detail |
| acknowledges_their_view | reflects their constraint, feeling or point in its own words (not just parroting) |
| follows_up_on_last_message | asks a question that builds on what the character just said |
| vague_or_evasive | is generic, dodges the question or says nothing concrete |
| dismissive_or_contempt | dismisses their concerns, or uses sarcasm, mockery or insults |
| pressure_or_ultimatum | uses threats, ultimatums, deadlines or "other offers" as leverage |
| defensive_or_blaming | deflects responsibility, or blames others or the character |
| situational_inquiry | asks about the situation behind their behaviour before judging (Lecture 5, attribution) |
| internal_attribution | explains their behaviour by who they are ("lazy", "careless") instead of the situation (Lecture 5, fundamental attribution error) |
| summarizes_their_point | restates what they said in its own words and checks it's right (Lecture 9, active listening) |

## Reporting

Add a **Validation** section to the README with:
- the number of players, messages and raters;
- the agreement table;
- the questionnaire medians;
- the top "what felt fake" themes;
- what you changed because of them.

Report a weak result as weak, and say what it means for how much to trust the scores.
