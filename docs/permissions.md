# Discord raid roles and web dashboard access

Configure raid access roles from the dashboard's Schedule → Discord roles section. These are
guild-local mappings from existing Discord role IDs to numeric levels:

| Level | Role | Typical capabilities |
| --- | --- | --- |
| 0 | Viewer | Read |
| 1 | Member | Attendance, signup and reminders |
| 2 | Reporter | Member actions and /tod |
| 3 | Raid Leader | Reporter actions plus /setup and /undo |

An officer who needs to adjust timers or correct reports can be given a regular
Discord role mapped to level 3. Do not grant the broad Discord Administrator
permission just for these two commands. If no raid role rules exist, non-admins
pass level 1/2 checks but not the level 3 checks. Once any rules exist, an
unmapped non-admin fails checked actions. A member can have multiple mapped
roles; any matching role at or above the required level grants that action.
Discord Administrator bypasses these raid-level checks.

- /setup: requires raid level >= 3 or Discord Administrator. Setting
  mention-role additionally requires Discord Administrator, even for a
  Raid Leader. Invalid targets and managed/everyone roles are rejected.
- /undo: requires raid level >= 3 or Discord Administrator, and a valid
  latest report. It may undo the report or correct minutes ago.
- The separate command-enabled policy still applies to slash commands.

## Web dashboard authorization is intentionally separate

For the guild list, OAuth identifies the user and administrator/owner guilds;
the server then checks fresh Discord member Administrator permission for
those installed guilds. Every protected guild endpoint checks the current
Discord Administrator permission again. A revoked admin cannot continue
using guild operations with an existing valid session. A recently promoted
admin may need to sign in again to refresh the guild list.

A user ID explicitly configured as a global owner in the initial setup gains global web owner access
to all guilds where this bot is installed, plus owner-only administration
such as system logs and broadcast. This is not a substitute for Discord
Administrator and does not bypass Discord slash-command role checks.
The Discord guild must exist in the bot's cache even for a configured bot
owner. Raid Leader alone (without Administrator or global owner access) cannot
enter the guild's web administration. Keep global bot owner IDs limited
to trusted operators. Do not share administrator credentials.
