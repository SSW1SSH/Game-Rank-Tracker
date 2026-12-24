# RANK TRACKER by SSW1SSH

A web app for logging your competitive ranks and seeing how you progress over a season.

## Features

- Tracks CS2 (Premier), Rocket League (Doubles and Standard), Apex Legends (Ranked BR), Yu-Gi-Oh! Master Duel and MTG Arena (Constructed and Limited)
- Rank progression and recent win rate graphs
- Latest ranks, plus your highest ranks of the season in the profile panel
- Accounts with unique usernames (one change allowed) and sign-in by email or username
- Undo for your newest entry, game colour themes, and a mobile layout

## Built with

HTML, CSS and JavaScript, [Chart.js](https://www.chartjs.org/), [Supabase](https://supabase.com/) (database, sign-in and an Edge Function) and GitHub Pages.

## Using it

1. Create an account, or sign in.
2. Pick a game and queue, then choose your rank or enter your rating.
3. Optionally add that session's wins and losses.
4. Click **Save rank**.

## Starting a new season

For each game, set the old season's `is_active` to `false`, then insert a new active season.

## Current limitations

- Ranks are entered manually.
- There is no password reset yet.
- Username sign-in needs its own attempt limit before wide public use.

## Disclaimer

This is an unofficial fan project, not affiliated with or endorsed by the makers of the games listed. Game names and icons belong to their owners.
