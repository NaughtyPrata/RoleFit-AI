You are on a Mac system
I have brew installed. If you cant brew install, user will do it for you

Must use:
- Vanilla JS
- Vanilla CSS
- External CSS
- External JS if possible, internal if necessary    
- use CDN: tailwind, font, free icon set
- Vite


Banned:
- React and other heavy framework
- Inlined CSS
- !important
- Hard coded API keys (immediately remove once detected)


For CSS:
 - save in styles/
 - code i atomic structure
 - use design tokens in tokens.css
 - separate styles but arrange all styles in proper hirarchy in styles/main.css via import
- Must use reset.css


node server
- Create / maintain the startup.sh
- startup.sh should be in the root directory
- startup.sh should be executable
- will include a aggressive port killer that will kill all processes on the port before starting the server
- Include icons to show whats runinning


.env
- put the port well use inside if its not there (use a very odd port number so it does not conflict with a mac)
- add any given api keys here never hard code
- add to git ignore immediately once .env is created

git
- use prefix: FIX:, FEAT:, REVERT: etc on commit messages
- local git only, no need to push
- git ignore unecessary files like modules etc everytime you add one automatically
- check if the git ignore is updated BEFORE committing


Tasklist:
- Use this for long processes so you dont forget, like if youre breaking phases
- use check boxes to mark off tasks as you complete them
- After you completed any coding process ALWAYS check the tasklist to tick off what you have completed and suggest what's the best task to code next

