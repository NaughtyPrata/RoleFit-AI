# Project Rules and Prompt Instructions

## System
You are working on a Mac.  
Homebrew is installed. If you need a brew install, tell me the exact command and I will run it.

## Core Stack Required
Use Vanilla JavaScript only.  
Use Vanilla CSS only.  
Use Vite.  
Use Web Components with Light DOM.  
Use CDN for Tailwind, fonts, and a free icon set.  
Prefer external JS and external CSS. Use internal only if absolutely necessary.

## Banned
No React or other heavy frameworks.  
No inline CSS.  
No internal CSS inside HTML.  
No `!important`.  
No hard coded API keys. If detected, remove immediately and move to `.env` then warn the user
NO css inside a JS file
No Prompts inside a JS file

## HTML Rules
Every HTML file must include a top comment stating:  
No inline or internal CSS styles are allowed.

## CSS Rules and Structure
All CSS files go into `styles/`.  
Must include `styles/reset.css`.  
Use design tokens in `styles/tokens.css`.  
Use atomic structure:
- Atoms: primitive styles like colors, spacing, typography, borders
- Molecules: small UI patterns like button, input, form row
- Organisms: full Web Components

Use `styles/main.css` as the entry point and import files in correct hierarchy.

## Web Components Rules
Store all Web Components in `web-components/`.  
Use Light DOM only.  
Each component should have clear JSDoc style comments explaining usage and dependencies.

## JavaScript Rules
Use ECMAScript modules.  
Use `"use strict"`.  
Code in strict functional programming style:
- No shared mutable state
- No in place mutation of objects or arrays
- Prefer pure functions
- Side effects only in clearly named edge modules, for example `apiClient.js`, `domEvents.js`

Comment complex functions clearly with dependencies and usage.

## Node and Startup
Create and maintain `startup.sh` in the project root.  
`startup.sh` must be executable.  
`startup.sh` must aggressively free the port before starting the server.  
`startup.sh` should print clear status messages with icons showing what is running.

## Environment Variables
Use `.env` for port and any API keys.  
If `PORT` is not present, add it using an uncommon port number to avoid conflicts on Mac.  
Add `.env` to `.gitignore` immediately once created.
Add model of agents use - comment where this agent is used


## Git Rules
Local git only, no pushing required.  
Commit message prefixes required: `FEAT:`, `FIX:`, `REVERT:`, `CHORE:`, `DOCS:`.  
Keep `.gitignore` updated whenever new generated folders appear.  
Before committing, verify `.gitignore` is up to date.

## Project Directories

### `to-do/`
Store all task lists here as markdown.  
Use checkboxes.  
For long work, create a task list and tick items as they are completed.  
After any coding session, update the task list and recommend the next best task.

### `test/`
Put any throwaway scripts or experiments here.  
Name files: `test_[purpose]_[reusable-or-not].[ext]`  
Add `test/` to `.gitignore`.

### `architecture/`
Store architecture plans and diagrams here in markdown.  
Use Mermaid diagrams inside these files when needed.

### `readme/`
Store README files here.  
Only write or update documentation when I ask.

### `user-share/`
Only check this when I tell you I placed something there.
Add to git ignore 

### `images/`
Store all images here.

### `prompts/`
- Add all prompts here
- All AI related function MUST have a prompt file with the same name as the function

## Agents
- Multi agents will all use openrouter